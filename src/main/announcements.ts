import {
  announcementEndpoint,
  announcementPlatforms,
  announcementVersion,
  readAnnouncement,
  safeAnnouncementUrl,
  validAnnouncementCursor,
  validAnnouncementId,
  announcementBusiness,
  type AnnouncementPage,
  type AnnouncementCursor,
  type AnnouncementRequest,
  type AnnouncementScope,
} from '../shared/announcements'
import { withDiagnostic } from '../shared/diagnostics'

export function announcementService(options: {
  version: string
  platform: string
  request?: typeof fetch
  open(url: string): Promise<unknown>
}) {
  const request = options.request ?? fetch
  function token(value: unknown): string | undefined {
    if (value === undefined || value === null) return undefined
    if (typeof value !== 'string' || !value || value.length > 20000 || /[\r\n]/.test(value))
      throw Error('Sign in again to load announcements.')
    return value
  }
  async function call(data: AnnouncementRequest, authToken?: string) {
    if (
      !announcementVersion(options.version) ||
      !announcementPlatforms.includes(options.platform as never)
    )
      throw Error('This app version cannot check announcements.')
    const response = await request(announcementEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify({ data }),
      signal: AbortSignal.timeout(20000),
    })
    const text = await response.text()
    if (text.length > 2000000) throw Error('Announcements are temporarily unavailable.')
    const payload = JSON.parse(text)
    if (!response.ok || payload.error || !payload.result)
      throw Object.assign(
        Error('Announcements are temporarily unavailable. Refresh and try again.'),
        { code: 'unavailable' },
      )
    return payload.result
  }
  return {
    page(authToken?: unknown, cursor?: unknown): Promise<AnnouncementPage> {
      return withDiagnostic('announcements.read', async () => {
        if (cursor !== undefined && !validAnnouncementCursor(cursor))
          throw Error('Refresh announcements to continue.')
        const data = await call(
          {
            action: 'list',
            version: options.version,
            platform: options.platform as (typeof announcementPlatforms)[number],
            ...(cursor ? { cursor: cursor as AnnouncementCursor } : {}),
          },
          token(authToken),
        )
        if (
          !Array.isArray(data.rows) ||
          data.rows.length > 100 ||
          (data.cursor !== null && !validAnnouncementCursor(data.cursor)) ||
          (data.business !== null && !announcementBusiness(data.business))
        )
          throw Error('Announcements are temporarily unavailable.')
        const rows = data.rows.map(readAnnouncement)
        if (
          rows.some(
            (row: ReturnType<typeof readAnnouncement>) =>
              !row || (row.scope === 'business' && row.business !== data.business),
          )
        )
          throw Error('Announcements are temporarily unavailable.')
        return { rows, cursor: data.cursor, business: data.business } as AnnouncementPage
      })
    },
    open(value: unknown): Promise<void> {
      return withDiagnostic('announcements.openLink', async () => {
        if (!value || typeof value !== 'object')
          throw Error('This announcement link is unavailable.')
        const v = value as Record<string, unknown>
        if (
          Object.keys(v).some((key) => !['id', 'scope', 'linkId', 'token'].includes(key)) ||
          !validAnnouncementId(v.id) ||
          !validAnnouncementId(v.linkId) ||
          !['global', 'business'].includes(String(v.scope))
        )
          throw Error('This announcement link is unavailable.')
        const result = await call(
          {
            action: 'resolve',
            version: options.version,
            platform: options.platform as (typeof announcementPlatforms)[number],
            id: v.id,
            scope: v.scope as AnnouncementScope,
            linkId: v.linkId,
          },
          token(v.token),
        )
        const url = safeAnnouncementUrl(result.url)
        if (!url) throw Error('This announcement link is unavailable.')
        await options.open(url)
      })
    },
  }
}
