import { timestampToMillis, unixSecondsToMillis, type LegacyDocument } from './legacy'

export interface ActivityHistoryQuery {
  rental: string
  assignment: string
  member: string
  status: 'all' | 'active' | 'ended'
  from: string
  to: string
}
export const emptyActivityQuery = (): ActivityHistoryQuery => ({
  rental: '',
  assignment: '',
  member: '',
  status: 'all',
  from: '',
  to: '',
})
export interface ActivityIdentity {
  name: string | null
  number: string | null
  source: 'visit' | 'profile' | 'receipt' | 'unavailable'
}
export interface ActivityHistoryRow extends ActivityIdentity {
  id: string
  memberId: string
  orderId: string
  rental: string
  productId: string
  assignment: string
  enteredAt: number | null
  endedAt: number | null
  status: 'Active' | 'Ending' | 'Ended'
}
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
export const historyText = (value: string) => value.trim().replace(/\s+/g, ' ').toLocaleLowerCase()
export const assignmentKey = (value: string) => historyText(value).replace(/^#\s*/, '')
function dateBoundary(value: string, end = false) {
  if (!value) return null
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Choose a valid history date.')
  const [year, month, day] = value.split('-').map(Number) as [number, number, number]
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day)
    throw new Error('Choose a valid history date.')
  if (end) date.setDate(date.getDate() + 1)
  return +date
}
export function validateActivityQuery(query: ActivityHistoryQuery) {
  if (
    [query.rental, query.assignment, query.member].some(
      (value) => typeof value !== 'string' || value.length > 200,
    ) ||
    !['all', 'active', 'ended'].includes(query.status)
  )
    throw new Error('Check the history search fields (up to 200 characters each).')
  const start = dateBoundary(query.from),
    end = dateBoundary(query.to, true)
  if (start !== null && end !== null && start >= end)
    throw new Error('The From date must be on or before the To date.')
  return { start, end }
}
export function activityHistoryRow(id: string, data: LegacyDocument): ActivityHistoryRow {
  const rental = Array.isArray(data.lockerRoomStatus) ? data.lockerRoomStatus : []
  const name = text(data.memberName) || null
  return {
    id,
    memberId: text(data.memberID),
    orderId: text(data.orderId),
    rental: text(rental[2]),
    productId: text(data.productId) || text(rental[3]),
    assignment:
      typeof rental[1] === 'string' || typeof rental[1] === 'number'
        ? String(rental[1]).trim()
        : '',
    enteredAt:
      timestampToMillis(data.timeIn) ??
      unixSecondsToMillis(data.timeIn) ??
      unixSecondsToMillis(rental[4]),
    endedAt:
      timestampToMillis(data.checkedOutAt) ??
      timestampToMillis(data.timeOut) ??
      unixSecondsToMillis(data.timeOut),
    status: data.active === true ? (data.goingInactive === true ? 'Ending' : 'Active') : 'Ended',
    name,
    number:
      typeof data.memberNumber === 'string' || typeof data.memberNumber === 'number'
        ? String(data.memberNumber)
        : null,
    source: name ? 'visit' : 'unavailable',
  }
}
export function matchesActivity(query: ActivityHistoryQuery, row: ActivityHistoryRow): boolean {
  const { start, end } = validateActivityQuery(query)
  const rental = historyText(query.rental),
    assignment = assignmentKey(query.assignment)
  return (
    (!rental || historyText(row.rental) === rental || historyText(row.productId) === rental) &&
    (!assignment || assignmentKey(row.assignment) === assignment) &&
    (query.status === 'all' ||
      (query.status === 'active' ? row.status !== 'Ended' : row.status === 'Ended')) &&
    (start === null || (row.enteredAt !== null && row.enteredAt >= start)) &&
    (end === null || (row.enteredAt !== null && row.enteredAt < end))
  )
}
export function matchesActivityMember(
  query: ActivityHistoryQuery,
  row: ActivityHistoryRow,
): boolean {
  const needle = historyText(query.member)
  return (
    !needle || historyText(`${row.name ?? ''} ${row.number ?? ''} ${row.memberId}`).includes(needle)
  )
}
