import { practiceService } from './practice-services'
import { workspacePages } from './workspace-pages'
import { diagnosticEvent, instrumentOperations, withDiagnostic } from '../shared/diagnostics'
import { refundEndpoint, type RefundQuote, type RefundRequest } from '../shared/refund-policy'
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  orderBy,
  limit,
  startAfter,
  type DocumentData,
  type DocumentSnapshot,
  type QueryDocumentSnapshot,
} from 'firebase/firestore/lite'
import { getFirebaseServices } from './firebase-membership'
import type { MembershipReader } from './membership-contracts'
import { posEndpoints } from '../shared/pos-policy'
import {
  emptyRegisterTotals,
  type SaleReceipt,
  type SaleRequest,
  type PosSettings,
  type RegisterTotals,
} from '../domain/pos'
function live_createPos(reader: Pick<MembershipReader, 'uid' | 'club'>) {
  const { auth, db } = getFirebaseServices(),
    path = `system/${reader.club}`
  let cursor: QueryDocumentSnapshot | undefined
  async function session() {
    if (auth.currentUser?.uid !== reader.uid) throw new Error('Sign in again.')
    const p = await getDoc(doc(db, 'users', reader.uid))
    if (p.data()?.access !== reader.club)
      throw new Error('Business access changed. Reopen point of sale.')
  }
  async function call<T>(kind: keyof typeof posEndpoints, data: unknown): Promise<T> {
    await session()
    const response = await fetch(posEndpoints[kind], {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${await auth.currentUser!.getIdToken()}`,
      },
      body: JSON.stringify({ data }),
    })
    const p = await response.json()
    if (!response.ok || p.error)
      throw Object.assign(
        new Error(p.error?.message || 'Save not confirmed; retry the same request.'),
        {
          code: p.error?.status,
          definitive: ['INVALID_ARGUMENT', 'FAILED_PRECONDITION'].includes(p.error?.status),
        },
      )
    return p.result ?? p.data
  }
  const receipt = (
    snapshot: QueryDocumentSnapshot | DocumentSnapshot<DocumentData>,
  ): SaleReceipt => {
    const d = snapshot.data()
    if (!d || d.schemaVersion !== 1 || !d.createdAt?.toMillis)
      throw new Error('Receipt could not be loaded.')
    return { ...d, id: snapshot.id, createdAt: d.createdAt.toMillis() } as SaleReceipt
  }
  async function refundCall<T>(data: unknown): Promise<T> {
    await session()
    const response = await fetch(refundEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${await auth.currentUser!.getIdToken()}`,
      },
      body: JSON.stringify({ data }),
    })
    const p = await response.json()
    if (!response.ok || p.error)
      throw Object.assign(
        Error(p.error?.message || 'Refund was not confirmed. Retry the same request.'),
        {
          code: p.error?.status,
          definitive: ['INVALID_ARGUMENT', 'FAILED_PRECONDITION', 'PERMISSION_DENIED'].includes(
            p.error?.status,
          ),
        },
      )
    return p.result
  }
  return instrumentOperations('pos', {
    refundQuote: (saleId: string) =>
      refundCall<RefundQuote>({ action: 'quote', business: reader.club, saleId }),
    refund: (data: RefundRequest) =>
      refundCall<{ saleId: string }>(data).finally(() => workspacePages.get(reader)?.clear()),
    async membershipRecipient(
      id: string,
    ): Promise<{ id: string; name: string; expiresAt: number | null }> {
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) throw new Error('Invalid member reference.')
      await session()
      const snapshot = await getDoc(doc(db, 'members', id))
      await session()
      const member = snapshot.data()
      if (!member || member.access !== reader.club)
        throw new Error('This member is unavailable in your business.')
      const expiration = Number(member.id_expiration)
      return {
        id,
        name: typeof member.name === 'string' ? member.name : id,
        expiresAt:
          member.id_expiration != null &&
          Number.isFinite(expiration) &&
          expiration >= 0 &&
          expiration * 1000 <= 8640000000000000
            ? expiration * 1000
            : null,
      }
    },
    async settings(): Promise<PosSettings> {
      await session()
      const [system, settings] = await Promise.all([
        getDoc(doc(db, 'system', reader.club)),
        getDoc(doc(db, path, 'posSettings', 'default')),
      ])
      const s = system.data() ?? {},
        d = settings.data()
      return {
        taxRateBps:
          d?.taxRateBps ??
          (typeof s.taxRate === 'number' && s.taxRate >= 0 && s.taxRate <= 1
            ? Math.round(s.taxRate * 10000)
            : null),
        receiptName: d?.receiptName || s.businessName || s.name || reader.club,
        receiptAddress: d?.receiptAddress || '',
        receiptFooter: d?.receiptFooter || 'Thank you for your visit.',
      }
    },
    checkOutRental: (data: {
      visitId: string
      expectedRevision: number
      expectedExpiresAt: number
      rentalCompleted: true
      itemsReturned: true
    }) => call('checkOutRental', { business: reader.club, ...data }),
    updateRental: (data: {
      visitId: string
      expectedRevision: number
      assignedRoom: string
      notes: string
      inside: boolean
      waiting: boolean
    }) => call('updateRental', { business: reader.club, ...data }),
    saveSettings: (settings: PosSettings) =>
      call('savePosSettings', { business: reader.club, ...settings }),
    cashDrop: (data: {
      requestId: string
      registerId: string
      amountCents: number
      note: string
    }) => call<{ dropId: string }>('cashDrop', { business: reader.club, ...data }),
    receiptRecipient: (saleId: string) =>
      call<{ email: string | null }>('sendSaleReceipt', {
        business: reader.club,
        action: 'recipient',
        saleId,
      }),
    emailReceipt: (saleId: string, email: string, requestId: string) =>
      call<{ status: 'sent' }>('sendSaleReceipt', {
        business: reader.club,
        action: 'send',
        saleId,
        email,
        requestId,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    async complete(request: SaleRequest) {
      await withDiagnostic(
        'checkout.commit',
        () =>
          call<{ saleId: string }>('completeSale', request).finally(() =>
            workspacePages.get(reader)?.clear(),
          ),
        request.requestId,
      )
      if (request.member?.draft || request.pendingMembers?.length)
        diagnosticEvent('checkout.memberCreationConfirmed')
      if (request.membershipAssignments?.length)
        diagnosticEvent('checkout.membershipAssignmentConfirmed')
      if (request.rentals?.some((rental) => !rental.renewalVisitId))
        diagnosticEvent('checkout.rentalAdmissionConfirmed')
      if (request.rentals?.some((rental) => !!rental.renewalVisitId))
        diagnosticEvent('checkout.rentalRenewalConfirmed')
      return this.receipt(request.requestId)
    },
    async receipt(id: string) {
      await session()
      const s = await getDoc(doc(db, path, 'sales', id))
      return s.exists() ? receipt(s) : null
    },
    async history(reset = true) {
      await session()
      if (reset) cursor = undefined
      const r = await getDocs(
        query(
          collection(db, path, 'sales'),
          orderBy('createdAt', 'desc'),
          ...(cursor ? [startAfter(cursor)] : []),
          limit(50),
        ),
      )
      cursor = r.docs.at(-1)
      return { rows: r.docs.map(receipt), more: r.size === 50 }
    },
    async totals(registerId: string, opening: number): Promise<RegisterTotals> {
      await session()
      const d = await getDoc(doc(db, path, 'registerTotals', registerId))
      return d.exists()
        ? ({ ...d.data(), cashDropCents: d.data().cashDropCents ?? 0 } as RegisterTotals)
        : emptyRegisterTotals(opening)
    },
  })
}
export type PosClient = ReturnType<typeof createPos>

export function createPos(
  ...args: Parameters<typeof live_createPos>
): ReturnType<typeof live_createPos> {
  const practice = practiceService('createPos', args)
  return practice === undefined
    ? live_createPos(...args)
    : (practice as ReturnType<typeof live_createPos>)
}
