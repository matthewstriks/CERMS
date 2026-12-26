import { practiceService } from './practice-services'
import {
  announcementEndpoint,
  readAnnouncement,
  validAnnouncementRequest,
  type AnnouncementData,
  type AnnouncementScope,
} from '../shared/announcements'
import { getFirebaseServices } from './firebase-membership'
import { instrumentOperations } from '../shared/diagnostics'

function live_createAnnouncementAdmin(reader: { uid: string; club: string }) {
  async function call(data: Record<string, unknown>) {
    if (!validAnnouncementRequest(data)) throw Error('Check the announcement details.')
    const { auth } = getFirebaseServices(),
      user = auth.currentUser
    if (!user || user.uid !== reader.uid) throw Error('Sign in again to manage announcements.')
    const response = await fetch(announcementEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${await user.getIdToken()}`,
      },
      body: JSON.stringify({ data }),
      signal: AbortSignal.timeout(30000),
    })
    const payload = await response.json()
    if (!response.ok || payload.error || !payload.result)
      throw Object.assign(
        Error(
          payload.error?.message ??
            'Announcement changes were not confirmed. Reload before retrying.',
        ),
        { code: payload.error?.status ?? 'unavailable' },
      )
    if (auth.currentUser?.uid !== reader.uid)
      throw Error('Your account changed. Reopen announcements.')
    return payload.result
  }
  const scope = (scope: AnnouncementScope) => ({
    scope,
    business: scope === 'global' ? null : reader.club,
  })
  return instrumentOperations('announcements.admin', {
    async list(target: AnnouncementScope, cursor?: string) {
      const result = await call({
        action: 'adminList',
        ...scope(target),
        ...(cursor ? { cursor } : {}),
      })
      if (!Array.isArray(result.rows) || typeof result.more !== 'boolean')
        throw Error('Announcements could not load.')
      const rows = result.rows.map(readAnnouncement)
      if (rows.some((row: ReturnType<typeof readAnnouncement>) => !row))
        throw Error('Announcements could not load.')
      return {
        rows: rows as NonNullable<ReturnType<typeof readAnnouncement>>[],
        more: result.more,
        cursor: result.cursor as string | null,
      }
    },
    async save(
      target: AnnouncementScope,
      id: string,
      expectedRevision: number,
      announcement: AnnouncementData,
    ) {
      const saved = readAnnouncement(
        await call({ action: 'save', ...scope(target), id, expectedRevision, announcement }),
      )
      if (!saved) throw Error('Reload announcements to confirm this save.')
      return saved
    },
    async pause(target: AnnouncementScope, id: string, expectedRevision: number) {
      return call({ action: 'pause', ...scope(target), id, expectedRevision })
    },
  })
}

export function createAnnouncementAdmin(
  ...args: Parameters<typeof live_createAnnouncementAdmin>
): ReturnType<typeof live_createAnnouncementAdmin> {
  const practice = practiceService('createAnnouncementAdmin', args)
  return practice === undefined
    ? live_createAnnouncementAdmin(...args)
    : (practice as ReturnType<typeof live_createAnnouncementAdmin>)
}
