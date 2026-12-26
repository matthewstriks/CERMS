import { practiceService } from './practice-services'
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  startAfter,
  limit,
  type QueryDocumentSnapshot,
} from 'firebase/firestore/lite'
import { getFirebaseServices } from './firebase-membership'
import { assertAccess, memberFromLegacy } from '../domain/legacy'
import { listPageSize } from '../domain/pagination'
import {
  activityHistoryRow,
  historyText,
  assignmentKey,
  matchesActivity,
  matchesActivityMember,
  validateActivityQuery,
  type ActivityHistoryQuery,
  type ActivityHistoryRow,
  type ActivityIdentity,
} from '../domain/activity-history'
import { withDiagnostic } from '../shared/diagnostics'

export interface ActivityHistoryPage {
  rows: ActivityHistoryRow[]
  cursor: string | null
  scanned: number
  unresolvedNames: number
}
export interface ActivityHistoryProgress {
  scanned: number
  matches: number
}
interface ScanCursor {
  fingerprint: string
  after?: QueryDocumentSnapshot
  pending: QueryDocumentSnapshot[]
  ready: ActivityHistoryRow[]
  exhausted: boolean
  scanned: number
  unresolvedNames: number
}
const segment = (value: string) =>
  !!value && value !== '.' && value !== '..' && !value.includes('/') && value.length <= 1500
function interruptible<T>(work: () => Promise<T>, signal: AbortSignal): Promise<T> {
  signal.throwIfAborted()
  return new Promise((resolve, reject) => {
    const stop = () => {
      signal.removeEventListener('abort', stop)
      reject(signal.reason)
    }
    signal.addEventListener('abort', stop, { once: true })
    try {
      work().then(
        (value) => {
          signal.removeEventListener('abort', stop)
          resolve(value)
        },
        (error) => {
          signal.removeEventListener('abort', stop)
          reject(error)
        },
      )
    } catch (error) {
      signal.removeEventListener('abort', stop)
      reject(error)
    }
  })
}
function live_createActivityHistory(reader: { uid: string; club: string }) {
  const { auth, db } = getFirebaseServices()
  const cursors = new Map<string, ScanCursor>()
  const identities = new Map<string, ActivityIdentity>()
  let closed = false
  async function session(signal: AbortSignal) {
    signal.throwIfAborted()
    if (closed || auth.currentUser?.uid !== reader.uid)
      throw new Error('Sign in again to search activity history.')
    const profile = await interruptible(() => getDoc(doc(db, 'users', reader.uid)), signal)
    signal.throwIfAborted()
    if (
      closed ||
      auth.currentUser?.uid !== reader.uid ||
      !profile.exists() ||
      profile.data().access !== reader.club
    ) {
      cursors.clear()
      identities.clear()
      throw new Error('Your business access changed. Reopen History in your current business.')
    }
  }
  async function identity(row: ActivityHistoryRow, signal: AbortSignal): Promise<ActivityIdentity> {
    if (row.name) return { name: row.name, number: row.number, source: 'visit' }
    if (!segment(row.memberId)) return { name: null, number: null, source: 'unavailable' }
    const cached = identities.get(row.memberId)
    if (cached) return cached
    // Missing/deleted member documents may be permission denied. Only an existing,
    // same-business profile or same-business saved receipt can supply a name.
    try {
      const member = await interruptible(() => getDoc(doc(db, 'members', row.memberId)), signal)
      signal.throwIfAborted()
      if (member.exists() && member.data().access === reader.club) {
        const saved = memberFromLegacy(member.id, member.data(), reader.club)
        const result: ActivityIdentity = {
          name: saved.name,
          number: saved.number,
          source: 'profile',
        }
        identities.set(row.memberId, result)
        return result
      }
    } catch {
      signal.throwIfAborted()
    }
    if (segment(row.orderId)) {
      try {
        const receipt = await interruptible(
          () => getDoc(doc(db, 'system', reader.club, 'sales', row.orderId)),
          signal,
        )
        signal.throwIfAborted()
        const data = receipt.data()
        if (receipt.exists() && data?.business === reader.club) {
          const snapshots: unknown[] = [
            ...(Array.isArray(data.members) ? data.members : []),
            data.member,
          ]
          const saved = snapshots.find(
            (entry): entry is { id: string; name: string; number?: string | number } =>
              !!entry &&
              typeof entry === 'object' &&
              'id' in entry &&
              entry.id === row.memberId &&
              'name' in entry &&
              typeof entry.name === 'string' &&
              !!entry.name.trim(),
          )
          if (saved)
            return {
              name: saved.name,
              number: saved.number === undefined ? null : String(saved.number),
              source: 'receipt',
            }
        }
      } catch {
        signal.throwIfAborted()
      }
    }
    return { name: null, number: null, source: 'unavailable' }
  }
  return {
    close() {
      closed = true
      cursors.clear()
      identities.clear()
    },
    clear() {
      cursors.clear()
      identities.clear()
    },
    page(
      filters: ActivityHistoryQuery,
      cursor: string | undefined,
      signal: AbortSignal,
      progress?: (state: ActivityHistoryProgress) => void,
    ): Promise<ActivityHistoryPage> {
      return withDiagnostic('history.activity.search', async () => {
        validateActivityQuery(filters)
        const fingerprint = JSON.stringify([
          historyText(filters.rental),
          assignmentKey(filters.assignment),
          historyText(filters.member),
          filters.status,
          filters.from,
          filters.to,
        ])
        const previous = cursor ? cursors.get(cursor) : undefined
        if (cursor && (!previous || previous.fingerprint !== fingerprint))
          throw new Error('This history page has expired. Refresh the activity search.')
        const state: ScanCursor = previous
          ? { ...previous, pending: [...previous.pending], ready: [...previous.ready] }
          : {
              fingerprint,
              pending: [],
              ready: [],
              exhausted: false,
              scanned: 0,
              unresolvedNames: 0,
            }
        const rows = [...state.ready]
        state.ready = []
        await session(signal)
        while (rows.length <= listPageSize) {
          signal.throwIfAborted()
          if (!state.pending.length) {
            if (state.exhausted) break
            await session(signal)
            const result = await interruptible(
              () =>
                getDocs(
                  query(
                    collection(db, 'activity'),
                    where('access', '==', reader.club),
                    ...(state.after ? [startAfter(state.after)] : []),
                    limit(listPageSize),
                  ),
                ),
              signal,
            )
            signal.throwIfAborted()
            const last = result.docs.at(-1)
            if (last && last.id === state.after?.id)
              throw new Error('Activity history did not advance. Refresh the search.')
            state.after = last ?? state.after
            state.pending = [...result.docs]
            state.exhausted = result.size < listPageSize
          }
          const snapshot = state.pending.shift()
          if (!snapshot) break
          const data = snapshot.data()
          assertAccess(data, reader.club)
          state.scanned++
          const activity = activityHistoryRow(snapshot.id, data)
          if (matchesActivity(filters, activity)) {
            const member = await identity(activity, signal)
            // Keep name-search gaps explicit instead of claiming unknown names did not match.
            if (
              filters.member.trim() &&
              !member.name &&
              !historyText(activity.memberId).includes(historyText(filters.member))
            )
              state.unresolvedNames++
            const row = { ...activity, ...member }
            if (matchesActivityMember(filters, row)) rows.push(row)
          }
          if (state.scanned % listPageSize === 0)
            progress?.({ scanned: state.scanned, matches: Math.min(rows.length, listPageSize) })
        }
        await session(signal)
        state.ready = rows.slice(listPageSize)
        const next = state.ready.length ? crypto.randomUUID() : null
        if (next) cursors.set(next, state)
        progress?.({ scanned: state.scanned, matches: Math.min(rows.length, listPageSize) })
        return {
          rows: rows.slice(0, listPageSize),
          cursor: next,
          scanned: state.scanned,
          unresolvedNames: state.unresolvedNames,
        }
      })
    },
  }
}

export function createActivityHistory(...args: Parameters<typeof live_createActivityHistory>): ReturnType<typeof live_createActivityHistory> {
 const practice = practiceService('createActivityHistory', args)
 return practice === undefined ? live_createActivityHistory(...args) : practice as ReturnType<typeof live_createActivityHistory>
}
