import type { NotificationSoundPreference } from '../shared/notification-sound-policy'
import type { StaffPermissions } from '../domain/staff-permissions'
import type { Member } from '../domain/legacy'

export type MemberSearchField = 'name' | 'dob' | 'id' | 'number' | 'type'
export interface MembershipQuery {
  search: string
  field: MemberSearchField
  dnaOnly: boolean
  cursor?: string
}
export interface MembershipPage {
  members: readonly Member[]
  nextCursor: string | null
}
export interface MemberVisit {
  id: string
  enteredAt: number | null
  leftAt: number | null
  rental: string
  location: string
}
export interface MemberOrder {
  id: string
  placedAt: number | null
  card: number | null
  giftCard: number | null
  cash: number | null
  total: number | null
}
export interface MembershipHistory {
  visits: readonly MemberVisit[]
  orders: readonly MemberOrder[]
  visitsLimited: boolean
  ordersLimited: boolean
  visitsNextCursor?: string | null
  ordersNextCursor?: string | null
}
export interface MembershipReader {
  readonly uid: string
  readonly club: string
  readonly notificationSoundPreference?: NotificationSoundPreference
  readonly themePreference?: 'light' | 'dark'
  readonly staffName: string
  readonly permissions?: StaffPermissions
  list(query: MembershipQuery, reuseFirstPage?: boolean): Promise<MembershipPage>
  history(
    memberId: string,
    page?: { visitsCursor?: string; ordersCursor?: string },
  ): Promise<MembershipHistory>
  close(): void
}
