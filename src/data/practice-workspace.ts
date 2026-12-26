// These handlers have only injected dependencies: the practice entry supplies a local database
// and simulated Auth, never firebase-admin, credentials, cloud URLs or an email service.
// @ts-expect-error Server implementation is untyped JavaScript.
import * as saleHandlers from '../../functions/pos.mjs'
const { completeSale, savePosSettings, updateRental, checkOutRental, cashDrop } = saleHandlers
// @ts-expect-error Server implementation is untyped JavaScript.
import { refundSale } from '../../functions/refunds.mjs'
// @ts-expect-error Server implementation is untyped JavaScript.
import { memberNotes } from '../../functions/member-notes.mjs'
// @ts-expect-error Server implementation is untyped JavaScript.
import { discountCodes } from '../../functions/discounts.mjs'
// @ts-expect-error Server implementation is untyped JavaScript.
import { createAccount } from '../../functions/staff-account.mjs'
// @ts-expect-error Server implementation is untyped JavaScript.
import { manageStaffAccounts } from '../../functions/staff-management.mjs'
// @ts-expect-error Server implementation is untyped JavaScript.
import { staffMessaging } from '../../functions/staff-messaging.mjs'
import { installPracticeServices } from './practice-services'
import { PracticeDatabase } from './practice-database'
import { practiceUid, practiceStamp, type PracticeDocument } from '../domain/practice-training'
import { memberFromLegacy, timestampToMillis } from '../domain/legacy'
import { admissionFromLegacy } from '../domain/admissions'
import { memberDuplicate } from '../domain/member-duplicates'
import {
  ownerUid,
  effectivePermissions,
  hasStaffPermission,
  validStaffPermissions,
  type StaffPermission,
} from '../domain/staff-permissions'
import { cashTotal, registerFromData } from '../domain/registers'
import {
  validProduct,
  validCategory,
  type CatalogProduct,
  type CatalogCategory,
} from '../domain/catalog'
import { emptyRegisterTotals, type SaleReceipt } from '../domain/pos'
import { catalogMembershipOptions, catalogMembershipOption } from './catalog-memberships'
import { memberHash, normalizeGovernmentId } from '../domain/dev-member'
import { dobVariants } from './membership-search'
import {
  activityHistoryRow,
  matchesActivity,
  matchesActivityMember,
  validateActivityQuery,
} from '../domain/activity-history'
import { memberEditFields, validateMemberEdit } from '../domain/member-edit'
import type { MembershipReader } from './membership-contracts'
import type { CatalogClient } from './firebase-catalog'
import type { PosClient } from './firebase-pos'
import type { RegisterClient } from './firebase-registers'
import type { ReportData } from '../domain/reports'
import { maxMemberFileBytes } from '../shared/member-files-policy'

type Handler = (request: any, dependencies: any) => Promise<any>
const uuid = () => crypto.randomUUID()
const catalogData = (raw: PracticeDocument) => {
  const { version: _version, updatedBy: _uid, updatedAt: _at, ...data } = raw
  return data
}
export class PracticeWorkspace {
  readonly reader: MembershipReader
  readonly uid: string
  private urls = new Set<string>()
  constructor(readonly db: PracticeDatabase) {
    this.uid = practiceUid(db.state.track)
    this.reader = {
      uid: this.uid,
      club: 'dev',
      staffName: 'Trainee',
      permissions: this.permissions(),
      notificationSoundPreference: { enabled: false, volume: 0 },
      list: async (q) => {
        const query = q.search.toLowerCase().trim(),
          offset = Number(q.cursor ?? 0)
        const rows = this.members().filter(
          (m) =>
            (!q.dnaOnly || m.dna) &&
            (!query ||
              String(
                q.field === 'number'
                  ? m.number
                  : q.field === 'dob'
                    ? m.dob
                    : q.field === 'id'
                      ? m.governmentId
                      : q.field === 'type'
                        ? m.membership
                        : m.name,
              )
                .toLowerCase()
                .includes(query)),
        )
        return {
          members: rows.slice(offset, offset + 50),
          nextCursor: rows.length > offset + 50 ? String(offset + 50) : null,
        }
      },
      history: async (id, page) => {
        const v = this.db
          .rows('activity')
          .filter((r) => r.data.memberID === id)
          .map((r) => {
            const d = r.data
            return {
              id: r.id,
              enteredAt: timestampToMillis(d.timeIn),
              leftAt: timestampToMillis(d.checkedOutAt),
              rental: d.lockerRoomStatus?.[2] ?? '',
              location: String(d.lockerRoomStatus?.[1] ?? ''),
            }
          })
        const sales = this.receipts()
          .filter((s) => s.member?.id === id || s.members?.some((m) => m.id === id))
          .map((s) => ({
            id: s.id,
            placedAt: s.createdAt,
            card:
              s.payments.filter((p) => p.method === 'card').reduce((n, p) => n + p.amountCents, 0) /
              100,
            giftCard: 0,
            cash:
              s.payments.filter((p) => p.method === 'cash').reduce((n, p) => n + p.amountCents, 0) /
              100,
            total: s.totalCents / 100,
          }))
        const a = Number(page?.visitsCursor ?? 0),
          b = Number(page?.ordersCursor ?? 0)
        return {
          visits: v.slice(a, a + 50),
          orders: sales.slice(b, b + 50),
          visitsLimited: false,
          ordersLimited: false,
          visitsNextCursor: v.length > a + 50 ? String(a + 50) : null,
          ordersNextCursor: sales.length > b + 50 ? String(b + 50) : null,
        }
      },
      close: () => {},
    }
  }
  permissions() {
    return effectivePermissions(
      this.uid,
      this.db.get(`system/dev/staffPermissions/${this.uid}`)?.permissions,
    )
  }
  private require(permission: StaffPermission) {
    if (!hasStaffPermission(this.uid, permission, this.permissions()))
      throw Error('Your practice employee role does not have this permission.')
  }
  private manager() {
    if (this.db.state.track !== 'management')
      throw Error('This action is part of manager/owner training.')
  }
  members() {
    return this.db
      .rows('members')
      .map((r) => memberFromLegacy(r.id, r.data, 'dev'))
      .sort((a, b) => a.name.localeCompare(b.name))
  }
  receipts() {
    return this.db
      .rows('system/dev/sales')
      .map(
        (r) =>
          ({ ...r.data, id: r.id, createdAt: timestampToMillis(r.data.createdAt)! }) as SaleReceipt,
      )
      .sort((a, b) => b.createdAt - a.createdAt)
  }
  private async call(handler: Handler, data: Record<string, unknown>) {
    const auth = {
      getUserByEmail: async (email: string) => {
        const u = this.db.rows('users').find((r) => r.data.email === email)
        if (!u)
          throw Object.assign(Error('Practice login not found'), { code: 'auth/user-not-found' })
        return { ...u.data, uid: u.id }
      },
      getUser: async (uid: string) =>
        this.db.get(`trainingAuth/${uid}`) ?? this.db.get(`users/${uid}`),
      createUser: async (user: any) => {
        if (!user.email.endsWith('.test'))
          throw Error('Use a made-up example.test email in training.')
        await this.db.change((s) => {
          s.documents[`trainingAuth/${user.uid}`] = {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            disabled: false,
          }
        })
      },
    }
    console.info('cerms.training.process.started')
    try {
      const result = await handler(
        { auth: { uid: this.uid }, data: { business: 'dev', ...data } },
        {
          db: this.db.admin(),
          auth,
          fail: (code: string, message: string) => {
            throw Object.assign(Error(message), { code, definitive: true })
          },
          timestamp: () => this.db.timestamp(),
        },
      )
      console.info('cerms.training.process.completed')
      return result
    } catch (e) {
      console.info('cerms.training.process.failed')
      throw e
    }
  }
  private page<T>(read: () => T[], size = 50) {
    let offset = 0
    return async (reset = true) => {
      if (reset) offset = 0
      const all = read(),
        rows = all.slice(offset, offset + size)
      offset += rows.length
      return { rows, more: offset < all.length }
    }
  }
  private images() {
    return {
      uploadImage: async (id: string, image: any) => {
        this.manager()
        const bytes = Uint8Array.from(atob(image.base64), (c) => c.charCodeAt(0)),
          hash = await crypto.subtle.digest('SHA-256', bytes)
        const name = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join(
          '',
        )
        const path = `cerms5/catalog/dev/products/${id}/${name}.webp`
        await this.db.change((s) => {
          s.documents[`trainingImages/${name}`] = { url: `data:image/webp;base64,${image.base64}` }
        })
        return path
      },
      getImage: async (_id: string, path: string) => {
        const hash = path.split('/').at(-1)?.replace('.webp', '')
        const image = this.db.get(`trainingImages/${hash}`)
        if (!image) throw Error('Practice image unavailable.')
        return image.url as string
      },
    }
  }
  private catalog(): CatalogClient {
    const read = () =>
      this.db
        .rows('system/dev/products')
        .map((r) => ({
          id: r.id,
          version: r.data.version,
          data: catalogData(r.data) as CatalogProduct,
        }))
        .sort((a, b) => a.data.name.localeCompare(b.data.name))
    return {
      ...this.images(),
      products: this.page(read),
      categories: async () =>
        this.db.rows('system/dev/categories').map((r) => ({
          id: r.id,
          version: r.data.version,
          data: catalogData(r.data) as unknown as CatalogCategory,
        })),
      save: async (kind, id, data, prior) => {
        this.manager()
        if (!(kind === 'products' ? validProduct(data) : validCategory(data)))
          throw Error('Check the catalog fields before saving.')
        return this.db.change((s) => {
          const path = `system/dev/${kind}/${id}`,
            old = s.documents[path]
          if ((old?.version ?? 0) !== prior)
            throw Error('This item changed. Refresh before saving.')
          s.documents[path] = {
            ...data,
            version: prior + 1,
            updatedAt: practiceStamp(Date.now()),
            updatedBy: this.uid,
          }
          if (kind === 'products' && prior === 0)
            s.documents[`training/createdProducts/${id}`] = { at: Date.now() }
          return prior + 1
        })
      },
      removeProduct: async (id, prior) => {
        this.require('deleteProducts')
        await this.db.change((s) => {
          const path = `system/dev/products/${id}`
          if (s.documents[path]?.version !== prior)
            throw Error('This product changed. Refresh first.')
          delete s.documents[path]
        })
      },
    }
  }
  private registers(): RegisterClient {
    const record = (id: string) => {
      const d = this.db.get(`system/dev/registers/${id}`)
      return d ? registerFromData(id, d) : null
    }
    const pages = new Map<
      string,
      (reset?: boolean) => Promise<{ rows: ReturnType<typeof registerFromData>[]; more: boolean }>
    >()
    return {
      get: async (id) => record(id),
      own: async () => {
        const id = this.db.get(`system/dev/registerOwners/${this.uid}`)?.registerId
        const r = id ? record(id) : null
        return r?.status === 'open' ? r : null
      },
      list: async (status, reset = true) => {
        if (!pages.has(status))
          pages.set(
            status,
            this.page(() =>
              this.db
                .rows('system/dev/registers')
                .filter((r) => r.data.status === status)
                .map((r) => registerFromData(r.id, r.data))
                .sort((a, b) => b.openedAt - a.openedAt),
            ),
          )
        return pages.get(status)!(reset) as any
      },
      open: async (id, counts) => {
        this.require('openRegisters')
        const total = cashTotal(counts)
        if (!/^[a-f0-9-]{36}$/.test(id)) throw Error('Invalid register request.')
        await this.db.change((s) => {
          const saved = s.documents[`system/dev/registers/${id}`]
          if (saved) {
            if (
              saved.ownerUid === this.uid &&
              saved.status === 'open' &&
              Object.entries(counts).every(([key, value]) => saved.openingCounts[key] === value)
            )
              return
            throw Error(
              'This request already saved different details or was closed. Refresh Registers.',
            )
          }
          const previous = s.documents[`system/dev/registerOwners/${this.uid}`]?.registerId
          if (previous && s.documents[`system/dev/registers/${previous}`]?.status === 'open')
            throw Error('You already have an open register.')
          s.documents[`system/dev/registers/${id}`] = {
            schemaVersion: 1,
            status: 'open',
            ownerUid: this.uid,
            ownerName: 'Trainee',
            openingCounts: counts,
            openingTotalCents: total,
            openedAt: practiceStamp(Date.now()),
            closingCounts: null,
            closingTotalCents: null,
            closedAt: null,
            closeNote: '',
          }
          s.documents[`system/dev/registerOwners/${this.uid}`] = { registerId: id }
        })
      },
      close: async (id, counts, note) => {
        const total = cashTotal(counts)
        if (!/^[a-f0-9-]{36}$/.test(id) || note.length > 2000)
          throw Error('Check the register and closing note.')
        await this.db.change((s) => {
          const d = s.documents[`system/dev/registers/${id}`]
          if (!d) throw Error('This register could not be found.')
          this.require(d.ownerUid === this.uid ? 'closeRegisters' : 'closeOtherRegisters')
          if (d.status === 'closed') {
            if (
              (d.closedByUid === this.uid || (!d.closedByUid && d.ownerUid === this.uid)) &&
              d.closeNote === note &&
              Object.entries(counts).every(([key, value]) => d.closingCounts?.[key] === value)
            )
              return
            throw Error(
              'This register was already closed with different values. Refresh to view its saved count.',
            )
          }
          Object.assign(d, {
            status: 'closed',
            closingCounts: counts,
            closingTotalCents: total,
            closedAt: practiceStamp(Date.now()),
            closedByUid: this.uid,
            closedByName: 'Trainee',
            closeNote: note,
          })
        })
      },
    }
  }
  private pos(): PosClient {
    return {
      settings: async () => ({
        taxRateBps: 0,
        receiptName: 'Training Club',
        receiptAddress: '',
        receiptFooter: 'Practice receipt',
        ...this.db.get('system/dev/posSettings/default'),
      }),
      saveSettings: async (settings) => {
        this.manager()
        return this.call(savePosSettings, { ...settings })
      },
      complete: async (data) => {
        await this.call(completeSale, data as any)
        return this.receipts().find((r) => r.id === data.requestId) ?? null
      },
      receipt: async (id) => this.receipts().find((r) => r.id === id) ?? null,
      history: this.page(() => this.receipts()),
      membershipRecipient: async (id) => {
        const member = this.members().find((m) => m.id === id)
        if (!member) throw Error('This member is unavailable.')
        return { id, name: member.name, expiresAt: member.expiresAt }
      },
      totals: async (id, opening) => ({
        ...emptyRegisterTotals(opening),
        ...this.db.get(`system/dev/registerTotals/${id}`),
      }),
      updateRental: async (data) => this.call(updateRental, data),
      checkOutRental: async (data) => this.call(checkOutRental, data),
      cashDrop: async (data) => this.call(cashDrop, data),
      refundQuote: async (saleId) => this.call(refundSale, { action: 'quote', saleId }),
      refund: async (data) => this.call(refundSale, data as any),
      receiptRecipient: async (saleId) => ({
        email: this.receipts().find((r) => r.id === saleId)?.member?.id
          ? (this.members().find(
              (m) => m.id === this.receipts().find((r) => r.id === saleId)?.member?.id,
            )?.email ?? null)
          : null,
      }),
      emailReceipt: async (saleId, email, requestId) => {
        if (!email.endsWith('.test')) throw Error('Use an example.test address in practice.')
        await this.db.change((s) => {
          s.documents[`training/receiptEmails/${requestId}`] = { saleId, email, simulated: true }
        })
        return { status: 'sent' as const }
      },
    }
  }
  private notes(memberId: string) {
    const call = (action: string, more: any = {}) =>
      this.call(memberNotes, { memberId, action, ...more })
    return {
      list: async () => {
        const first = await call('list', { cursor: null })
        let cursor = first.nextCursor
        while (cursor) {
          const page = await call('list', { cursor })
          first.notes.push(...page.notes)
          cursor = page.nextCursor
        }
        return { ...first, nextCursor: null }
      },
      add: (requestId: string, text: string) => call('add', { requestId, text }),
      remove: (noteId: string) => call('remove', { noteId }),
      dna: (requestId: string, enabled: boolean, reason: string, expectedDna: boolean) =>
        call('dna', { requestId, enabled, reason, expectedDna }),
    }
  }
  private staff() {
    const list = this.page(() =>
      this.db.rows('users').map((r) => ({
        uid: r.id,
        name: r.data.displayName,
        email: r.data.email,
        club: 'dev',
        profileVersion: this.db.version(`users/${r.id}`),
      })),
    )
    return {
      list: (reset = true) => {
        this.manager()
        return list(reset)
      },
      profile: async (uid: string) => {
        this.manager()
        const r = this.db.get(`users/${uid}`)
        if (!r) throw Error('Staff account unavailable.')
        return {
          uid,
          name: r.displayName,
          email: r.email,
          club: 'dev',
          profileVersion: this.db.version(`users/${uid}`),
        }
      },
      permissions: async (uid: string) => {
        this.manager()
        return {
          permissions: effectivePermissions(
            uid,
            this.db.get(`system/dev/staffPermissions/${uid}`)?.permissions,
          ),
          updateTime: String(this.db.state.revision),
        }
      },
      savePermissions: async (uid: string, permissions: any) => {
        this.manager()
        if (uid === ownerUid || !validStaffPermissions(permissions))
          throw Error('Owner permissions cannot be changed.')
        await this.db.change((s) => {
          s.documents[`system/dev/staffPermissions/${uid}`] = { permissions }
        })
      },
      create: async (draft: any, requestId: string) => {
        this.manager()
        return this.call(createAccount, { ...draft, requestId })
      },
      updateProfile: async (
        uid: string,
        profile: any,
        expectedProfileVersion: string,
        requestId: string,
      ) =>
        this.call(manageStaffAccounts, {
          action: 'update',
          uid,
          profile,
          expectedProfileVersion,
          requestId,
        }),
      remove: async (uid: string, expectedProfileVersion: string, requestId: string) =>
        this.call(manageStaffAccounts, {
          action: 'remove',
          uid,
          expectedProfileVersion,
          requestId,
        }),
    }
  }
  private watch<T>(read: () => T, receive: (value: T) => void) {
    receive(read())
    return this.db.subscribe(() => receive(read()))
  }
  private messaging() {
    const call = (action: string, more: any = {}) => this.call(staffMessaging, { action, ...more })
    const chat = (r: any) => ({
      ...r.data,
      id: r.id,
      updatedAt: timestampToMillis(r.data.updatedAt),
      lastMessage: r.data.lastMessage
        ? { ...r.data.lastMessage, sentAt: timestampToMillis(r.data.lastMessage.sentAt) }
        : null,
      readBy: Object.fromEntries(
        Object.entries(r.data.readBy ?? {}).map(([k, v]: [string, any]) => [
          k,
          { ...v, readAt: timestampToMillis(v.readAt) },
        ]),
      ),
    })
    const chats = () =>
      this.db
        .rows('system/dev/staffChats')
        .filter((r) => r.data.participantUids.includes(this.uid))
        .map(chat)
    const messages = (id: string) =>
      this.db
        .rows(`system/dev/staffChats/${id}/messages`)
        .map((r) => ({
          ...r.data,
          id: r.id,
          sequence: Number(r.data.sequence),
          sentAt: timestampToMillis(r.data.sentAt),
        }))
        .sort((a, b) => a.sequence - b.sequence)
    return {
      directory: async () => (await call('directory', { cursor: null })).staff,
      start: (recipients: string[]) => call('start', { recipients }),
      pending: () => undefined,
      send: (chatId: string, text: string) => call('send', { chatId, text, requestId: uuid() }),
      read: (chatId: string, messageId: string) => call('read', { chatId, messageId }),
      search: (chatId: string, query: string, before: number | null) =>
        call('search', { chatId, query, before }),
      subscribeChats: (receive: any) =>
        this.watch(() => ({ rows: chats(), status: 'live', more: false }), receive),
      subscribeUnreadCount: (receive: any) => this.watch(() => 0, receive),
      olderChats: async () => ({ rows: [], more: false }),
      subscribeChat: (id: string, receive: any) =>
        this.watch(() => ({ rows: chats().filter((r) => r.id === id), status: 'live' }), receive),
      subscribeMessages: (id: string, receive: any) =>
        this.watch(() => ({ rows: messages(id).slice(-50), status: 'live' }), receive),
      olderMessages: async (id: string, before: number) => ({
        rows: messages(id)
          .filter((m) => m.sequence < before)
          .slice(-50),
        more: false,
      }),
    }
  }
  private admissions(receive: any) {
    return this.watch(
      () => ({
        status: 'live',
        rows: this.db
          .rows('activity')
          .filter((r) => r.data.active && !r.data.goingInactive)
          .map((r) => {
            const member = this.members().find((m) => m.id === r.data.memberID)
            return {
              ...admissionFromLegacy(r.id, r.data, 'dev'),
              memberName: member?.name ?? 'Member not found',
              memberNumber: member?.number ?? '',
              membershipType: member?.membership ?? '',
              memberStatus: member ? 'ready' : 'missing',
              dna: member?.dna ?? false,
              tagged: member?.tagged ?? false,
            }
          }),
      }),
      receive,
    )
  }
  private activity() {
    let closed = false
    return {
      close: () => {
        closed = true
      },
      clear: () => {},
      page: async (
        filters: any,
        cursor: string | undefined,
        signal: AbortSignal,
        progress?: any,
      ) => {
        signal.throwIfAborted()
        if (closed) throw Error('History is closed.')
        validateActivityQuery(filters)
        const all = this.db
            .rows('activity')
            .map((r) => {
              const row = activityHistoryRow(r.id, r.data),
                m = this.members().find((m) => m.id === row.memberId)
              return m
                ? { ...row, name: m.name, number: m.number, source: 'profile' as const }
                : row
            })
            .filter((r) => matchesActivity(filters, r) && matchesActivityMember(filters, r)),
          offset = Number(cursor ?? 0)
        progress?.({ scanned: this.db.rows('activity').length, matches: all.length })
        return {
          rows: all.slice(offset, offset + 50),
          cursor: all.length > offset + 50 ? String(offset + 50) : null,
          scanned: this.db.rows('activity').length,
          unresolvedNames: 0,
        }
      },
    }
  }
  private reports() {
    return {
      load: async (range: any, signal: AbortSignal): Promise<ReportData> => {
        signal.throwIfAborted()
        return {
          business: 'dev',
          range,
          loadedAt: Date.now(),
          sales: { rows: this.receipts() },
          members: {
            rows: this.members().map((m) => ({
              id: m.id,
              name: m.name,
              number: m.number,
              plan: m.membership,
              expiresAt: m.expiresAt,
              createdAt: m.createdAt,
              dna: m.dna,
            })),
          },
          rentals: {
            rows: this.db.rows('activity').map((r) => {
              const d = r.data
              return {
                id: r.id,
                memberId: d.memberID,
                name: d.lockerRoomStatus?.[2] ?? '',
                enteredAt: timestampToMillis(d.timeIn),
                endedAt: timestampToMillis(d.checkedOutAt),
                expiresAt: d.lockerRoomStatus?.[5] * 1000,
                active: d.active,
                inside: d.currIn,
                waiting: d.waitlist,
              }
            }),
          },
          registers: {
            rows: this.db
              .rows('system/dev/registers')
              .filter((r) => r.data.status === 'closed')
              .map((r) => {
                const record = registerFromData(r.id, r.data),
                  totals = this.db.get(`system/dev/registerTotals/${r.id}`)
                return {
                  record,
                  totals: (totals ?? emptyRegisterTotals(record.openingTotalCents)) as any,
                  hasLedger: !!totals,
                }
              }),
          },
        }
      },
    }
  }
  private memberManagement() {
    return {
      load: async (id: string) => {
        const m = this.members().find((m) => m.id === id)
        if (!m) throw Error('Member not found.')
        return {
          id,
          number: m.number,
          membershipName: m.membership,
          snapshot: { updateTime: this.db.version(`members/${id}`) },
          draft: {
            firstName: m.firstName,
            middleName: m.middleName,
            lastName: m.lastName,
            suffix: this.db.get(`members/${id}`)?.suffix ?? '',
            birthDate: dobVariants(m.dob)[0] ?? m.dob,
            governmentId: m.governmentId,
            governmentIdType: m.governmentIdState,
            email: m.email,
            phone: m.phone,
            expiresAt: m.expiresAt! / 1000,
            dna: m.dna,
            tagged: m.tagged,
            productId: '',
          },
        }
      },
      options: () => catalogMembershipOptions(this.catalog(), this.uid),
      save: async (original: any, input: any) => {
        this.require('editMembers')
        const d = validateMemberEdit(input)
        await this.db.change(async (s) => {
          const m = s.documents[`members/${original.id}`]
          if (!m) throw Error('Member not found.')
          if (d.dna !== original.draft.dna) throw Error('Change DNA in member notes with a reason.')
          let membershipName = original.membershipName
          if (d.productId) {
            const product = s.documents[`system/dev/products/${d.productId}`]
            const data = product && catalogData(product)
            const option =
              data && validProduct(data) && catalogMembershipOption(d.productId, data, this.uid)
            if (!option) throw Error('Choose an active membership product available to you.')
            membershipName = option.name
          }
          const fields: Record<string, unknown> = memberEditFields(d, membershipName, this.uid)
          if (this.db.version(`members/${original.id}`) !== original.snapshot.updateTime) {
            if (Object.entries(fields).every(([key, value]) => m[key] === value)) return
            throw Error(
              'This member changed since you opened the editor. Close and reopen it before saving.',
            )
          }
          if (m.schemaVersion === 2) {
            const path = `system/dev/memberIdentities/${m.identityKey}`
            if (s.documents[path]?.memberId !== original.id)
              throw Error('This member’s identity reservation could not be verified.')
            const key = await memberHash([
              'dev',
              d.governmentIdType,
              normalizeGovernmentId(d.governmentId),
              d.birthDate,
            ])
            if (key !== m.identityKey) {
              const next = `system/dev/memberIdentities/${key}`
              if (s.documents[next])
                throw Error('Another member already uses this issuing state, ID and date of birth.')
              delete s.documents[path]
              s.documents[next] = { access: 'dev', memberId: original.id }
              fields.identityKey = key
            }
          }
          Object.assign(m, fields, { updatedAt: practiceStamp(Date.now()) })
        })
      },
      remove: async (original: any) => {
        this.require('deleteMembers')
        await this.db.change((s) => {
          const m = s.documents[`members/${original.id}`]
          if (!m) return
          if (this.db.version(`members/${original.id}`) !== original.snapshot.updateTime)
            throw Error('This member changed. Reopen the delete confirmation before continuing.')
          if (m.checkedIn) throw Error('Checked-in members cannot be deleted.')
          if (m.schemaVersion === 2) {
            const path = `system/dev/memberIdentities/${m.identityKey}`
            if (s.documents[path]?.memberId !== original.id)
              throw Error('This member’s identity reservation could not be verified.')
            delete s.documents[path]
          }
          delete s.documents[`members/${original.id}`]
        })
      },
    }
  }
  private files(id: string) {
    const path = `system/dev/memberFiles/${id}/files`
    return {
      list: async (cursor?: string) => {
        const all = this.db.rows(path),
          offset = Number(cursor ?? 0)
        return {
          rows: all
            .slice(offset, offset + 50)
            .map((r) => ({ ...r.data, id: r.id, blob: undefined })),
          more: all.length > offset + 50,
          cursor: all.length > offset + 50 ? String(offset + 50) : null,
        }
      },
      upload: async (file: File, fileId: string) => {
        this.require('editMembers')
        if (!file.size || file.size > maxMemberFileBytes)
          throw Error('Choose a non-empty file up to 20 MB.')
        await this.db.change((s) => {
          s.documents[`${path}/${fileId}`] = {
            name: file.name,
            size: file.size,
            contentType: file.type || 'application/octet-stream',
            viewable: file.type.startsWith('image/') || file.type === 'application/pdf',
            uploadedBy: 'Trainee',
            createdAt: Date.now(),
            blob: file,
          }
        })
        return { fileId }
      },
      url: async (fileId: string) => {
        const f = this.db.get(`${path}/${fileId}`)
        if (!f) throw Error('File not found.')
        const url = URL.createObjectURL(f.blob)
        this.urls.add(url)
        return url
      },
    }
  }
  private account() {
    const get = () => ({
      displayName: 'Trainee',
      profileEmail: 'trainee@example.test',
      email: 'trainee@example.test',
      emailVerified: true,
      version: String(this.db.state.revision),
      ...this.db.get('training/account/settings'),
    })
    return {
      get: async () => get(),
      refreshVerification: async () => get(),
      saveName: async (displayName: string) => {
        await this.db.change((s) => {
          s.documents['training/account/settings'] = { ...get(), displayName }
        })
      },
      verify: async () => {},
      changeEmail: async (email: string) => {
        if (!email.endsWith('.test')) throw Error('Use an example.test practice address.')
        await this.db.change((s) => {
          s.documents['training/account/settings'] = { ...get(), email }
        })
      },
      changePassword: async (_current: string, next: string) => {
        if (next.length < 12 || next.length > 128) throw Error('Use 12–128 characters.')
      },
    }
  }
  resolve = (name: string, args: any[]): any => {
    const reader = args[0]
    if (typeof reader === 'object' && (reader.uid !== this.uid || reader.club !== 'dev'))
      throw Error('Unknown practice session.')
    if (name === 'subscribeAdmissions') return this.admissions(args[1])
    if (name === 'recordMemberView')
      return this.db.change((s) => {
        s.documents[`training/viewed/${args[1]}`] = { at: Date.now() }
      })
    if (name === 'findMemberDuplicates') {
      args[2]?.throwIfAborted()
      return Promise.resolve(
        this.members()
          .map((m) => memberDuplicate(args[1], m))
          .filter(Boolean),
      )
    }
    if (name === 'saveNotificationSoundPreference')
      return this.db.change((s) => {
        s.documents['training/sound/preference'] = args[1]
      })
    let result: any
    switch (name) {
      case 'createCatalog':
        result = this.catalog()
        break
      case 'createPos':
        result = this.pos()
        break
      case 'createRegisters':
        result = this.registers()
        break
      case 'createStaffManager':
        result = this.staff()
        break
      case 'createMemberNotes':
        result = this.notes(args[1])
        break
      case 'createMessaging':
        result = this.messaging()
        break
      case 'createReports':
        result = this.reports()
        break
      case 'createActivityHistory':
        result = this.activity()
        break
      case 'createMemberManagement':
        result = this.memberManagement()
        break
      case 'createMemberFiles':
        result = this.files(args[1])
        break
      case 'productImageClient':
        result = this.images()
        break
      case 'createAccountSettings':
        result = this.account()
        break
      case 'createDiscounts':
        result = {
          list: (cursor?: string) =>
            this.call(discountCodes, { action: 'list', ...(cursor ? { cursor } : {}) }),
          save: (rule: any, expectedVersion: number) =>
            this.call(discountCodes, { action: 'save', rule, expectedVersion }),
          archive: (code: string, expectedVersion: number) =>
            this.call(discountCodes, { action: 'archive', code, expectedVersion }),
          quote: (code: string, lines: any, memberId: string | null) =>
            this.call(discountCodes, { action: 'quote', code, lines, memberId }),
        }
        break
      case 'createMemberLog':
        result = {
          viewed: async () => {
            await this.db.change((s) => {
              s.documents[`training/viewed/${args[1]}`] = { at: Date.now() }
            })
          },
          list: async () => ({ entries: [], more: false }),
        }
        break
      case 'createInventoryEmailSettings':
        result = {
          get: async () => ({
            enabled: false,
            recipients: [],
            revision: 0,
            ...this.db.get('training/inventory/settings'),
          }),
          save: async (enabled: boolean, recipients: string[], expectedRevision: number) => {
            this.manager()
            if (recipients.some((e) => !e.endsWith('.test')))
              throw Error('Use example.test recipients in practice.')
            const d = { enabled, recipients, revision: expectedRevision + 1 }
            await this.db.change((s) => {
              s.documents['training/inventory/settings'] = d
            })
            return d
          },
        }
        break
      case 'createAnnouncementAdmin':
        result = {
          list: async () => ({ rows: [], more: false, cursor: null }),
          save: async () => {
            throw Error('Announcements are not published from practice.')
          },
          pause: async () => {
            throw Error('Announcements are not changed from practice.')
          },
        }
        break
      default:
        throw Error(`This process is unavailable in practice (${name}).`)
    }
    return result
  }
  install() {
    installPracticeServices(this.resolve)
  }
  dispose() {
    for (const url of this.urls) URL.revokeObjectURL(url)
    this.urls.clear()
  }
}
