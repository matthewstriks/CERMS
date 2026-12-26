export const announcementEndpoint =
  'https://us-central1-cerms-7af24.cloudfunctions.net/desktopAnnouncements'
export const announcementOwner = 'c7D7AH07kgXmjn8tSiOgzHscLZ12'
export const announcementPlatforms = ['win32', 'darwin', 'linux'] as const
export type AnnouncementPlatform = (typeof announcementPlatforms)[number]
export type AnnouncementScope = 'global' | 'business'
export interface AnnouncementLink {
  id: string
  label: string
  url: string
  platform: AnnouncementPlatform | 'all'
}
export interface AnnouncementData {
  title: string
  message: string
  kind: 'info' | 'warning' | 'update'
  enabled: boolean
  dismissible: boolean
  beforeVersion: string | null
  platforms: AnnouncementPlatform[]
  startsAt: number | null
  endsAt: number | null
  links: AnnouncementLink[]
}
export interface Announcement extends AnnouncementData {
  id: string
  scope: AnnouncementScope
  business: string | null
  revision: number
  createdAt: number
  updatedAt: number
}
export interface AnnouncementCursor {
  global: string | null
  business: string | null
}
export interface AnnouncementPage {
  rows: Announcement[]
  cursor: AnnouncementCursor | null
  business: string | null
}
const uuid = (v: unknown): v is string =>
  typeof v === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(v)
export const validAnnouncementId = uuid
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v)
const exact = (v: Record<string, unknown>, keys: string[]) =>
  Object.keys(v).sort().join() === keys.sort().join()
export function announcementBusiness(v: unknown): v is string {
  return (
    typeof v === 'string' &&
    v === v.trim() &&
    v.length > 0 &&
    v !== '.' &&
    v !== '..' &&
    !v.includes('/') &&
    !/^__.*__$/.test(v) &&
    new TextEncoder().encode(v).length <= 1500
  )
}
export function safeAnnouncementUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2048 || /[\u0000-\u0020\u007f]/.test(value))
    return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      !!url.hostname &&
      url.href.length <= 2048
      ? url.href
      : null
  } catch {
    return null
  }
}
/** Semantic ordering, including alpha.9 < alpha.12 and prereleases < stable. */
export function announcementVersion(value: unknown): { main: number[]; pre: string[] } | null {
  if (typeof value !== 'string' || value.length > 80) return null
  const match =
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/.exec(
      value,
    )
  if (!match) return null
  const main = match.slice(1, 4).map(Number),
    pre = match[4]?.split('.') ?? []
  if (
    main.some((n) => !Number.isSafeInteger(n)) ||
    pre.some(
      (p) =>
        /^\d+$/.test(p) &&
        ((p.length > 1 && p.startsWith('0')) || !Number.isSafeInteger(Number(p))),
    )
  )
    return null
  return { main, pre }
}
export function compareAnnouncementVersions(left: string, right: string): number | null {
  const a = announcementVersion(left),
    b = announcementVersion(right)
  if (!a || !b) return null
  for (let i = 0; i < 3; i++) if (a.main[i] !== b.main[i]) return a.main[i]! < b.main[i]! ? -1 : 1
  if (!a.pre.length || !b.pre.length)
    return a.pre.length === b.pre.length ? 0 : a.pre.length ? -1 : 1
  for (let i = 0; i < Math.max(a.pre.length, b.pre.length); i++) {
    const x = a.pre[i],
      y = b.pre[i]
    if (x === y) continue
    if (x === undefined || y === undefined) return x === undefined ? -1 : 1
    const xn = /^\d+$/.test(x),
      yn = /^\d+$/.test(y)
    if (xn && yn) return Number(x) < Number(y) ? -1 : 1
    if (xn !== yn) return xn ? -1 : 1
    return x < y ? -1 : 1
  }
  return 0
}
export function validateAnnouncementData(value: unknown): AnnouncementData {
  if (
    !object(value) ||
    !exact(value, [
      'title',
      'message',
      'kind',
      'enabled',
      'dismissible',
      'beforeVersion',
      'platforms',
      'startsAt',
      'endsAt',
      'links',
    ])
  )
    throw new Error('Check the announcement fields.')
  const d = value as unknown as AnnouncementData
  if (
    typeof d.title !== 'string' ||
    !d.title.trim() ||
    d.title.length > 120 ||
    typeof d.message !== 'string' ||
    !d.message.trim() ||
    d.message.length > 1200
  )
    throw new Error('Enter a title up to 120 characters and a message up to 1,200 characters.')
  if (
    !['info', 'warning', 'update'].includes(d.kind) ||
    typeof d.enabled !== 'boolean' ||
    typeof d.dismissible !== 'boolean'
  )
    throw new Error('Choose a valid announcement type.')
  if (
    !Array.isArray(d.platforms) ||
    !d.platforms.length ||
    d.platforms.length > 3 ||
    new Set(d.platforms).size !== d.platforms.length ||
    !d.platforms.every((p) => announcementPlatforms.includes(p))
  )
    throw new Error('Choose at least one supported platform.')
  if (d.beforeVersion !== null && !announcementVersion(d.beforeVersion))
    throw new Error('Enter a full target version, such as 5.0.0-alpha.13.')
  const validTime = (v: unknown) =>
    v === null ||
    (typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= 8640000000000000)
  if (
    !validTime(d.startsAt) ||
    !validTime(d.endsAt) ||
    (d.startsAt !== null && d.endsAt !== null && d.endsAt <= d.startsAt)
  )
    throw new Error('Choose an ending time after the starting time.')
  if (
    !Array.isArray(d.links) ||
    d.links.length > 3 ||
    new Set(d.links.map((l) => l?.id)).size !== d.links.length
  )
    throw new Error('Use up to three distinct announcement links.')
  for (const link of d.links)
    if (
      !object(link) ||
      !exact(link as unknown as Record<string, unknown>, ['id', 'label', 'url', 'platform']) ||
      !uuid(link.id) ||
      typeof link.label !== 'string' ||
      !link.label.trim() ||
      link.label.length > 80 ||
      !safeAnnouncementUrl(link.url) ||
      !['all', ...announcementPlatforms].includes(link.platform)
    )
      throw new Error('Each link needs a label, a supported platform, and an HTTPS web address.')
  if (
    d.kind === 'update' &&
    (!d.beforeVersion ||
      !d.platforms.every((p) => d.links.some((l) => l.platform === 'all' || l.platform === p)))
  )
    throw new Error(
      'Update notices need a target version and a download link for every selected platform.',
    )
  return {
    title: d.title.trim(),
    message: d.message.trim(),
    kind: d.kind,
    enabled: d.enabled,
    dismissible: d.dismissible,
    beforeVersion: d.beforeVersion,
    platforms: [...d.platforms].sort(),
    startsAt: d.startsAt,
    endsAt: d.endsAt,
    links: d.links.map((l) => ({
      id: l.id,
      label: l.label.trim(),
      url: safeAnnouncementUrl(l.url)!,
      platform: l.platform,
    })),
  }
}
export function readAnnouncement(value: unknown): Announcement | null {
  try {
    if (!object(value)) return null
    const { id, scope, business, revision, createdAt, updatedAt, ...data } = value
    if (
      !uuid(id) ||
      !['global', 'business'].includes(String(scope)) ||
      (scope === 'global' ? business !== null : !announcementBusiness(business)) ||
      !Number.isSafeInteger(revision) ||
      Number(revision) < 1 ||
      typeof createdAt !== 'number' ||
      !Number.isFinite(createdAt) ||
      typeof updatedAt !== 'number' ||
      !Number.isFinite(updatedAt)
    )
      return null
    return {
      ...validateAnnouncementData(data),
      id,
      scope: scope as AnnouncementScope,
      business: business as string | null,
      revision: revision as number,
      createdAt,
      updatedAt,
    }
  } catch {
    return null
  }
}
export function announcementVisible(
  d: AnnouncementData,
  version: string,
  platform: string,
  now = Date.now(),
): boolean {
  if (
    !d.enabled ||
    !d.platforms.includes(platform as AnnouncementPlatform) ||
    (d.startsAt !== null && now < d.startsAt) ||
    (d.endsAt !== null && now >= d.endsAt)
  )
    return false
  if (d.beforeVersion !== null) {
    const order = compareAnnouncementVersions(version, d.beforeVersion)
    if (order === null || order >= 0) return false
  }
  return true
}
export function applicableAnnouncementLinks(d: AnnouncementData, platform: string) {
  return d.links.filter((l) => l.platform === 'all' || l.platform === platform)
}
export function validAnnouncementCursor(value: unknown): value is AnnouncementCursor {
  return (
    object(value) &&
    exact(value, ['global', 'business']) &&
    [value.global, value.business].every((v) => v === null || uuid(v))
  )
}
export type AnnouncementRequest =
  | { action: 'list'; version: string; platform: AnnouncementPlatform; cursor?: AnnouncementCursor }
  | {
      action: 'resolve'
      version: string
      platform: AnnouncementPlatform
      id: string
      scope: AnnouncementScope
      linkId: string
    }
  | { action: 'adminList'; scope: AnnouncementScope; business: string | null; cursor?: string }
  | {
      action: 'save'
      scope: AnnouncementScope
      business: string | null
      id: string
      expectedRevision: number
      announcement: AnnouncementData
    }
  | {
      action: 'pause'
      scope: AnnouncementScope
      business: string | null
      id: string
      expectedRevision: number
    }
export function validAnnouncementRequest(value: unknown): value is AnnouncementRequest {
  try {
    if (!object(value)) return false
    const action = value.action
    if (action === 'list')
      return (
        exact(value, ['action', 'version', 'platform', ...('cursor' in value ? ['cursor'] : [])]) &&
        !!announcementVersion(value.version) &&
        announcementPlatforms.includes(value.platform as AnnouncementPlatform) &&
        (!('cursor' in value) || validAnnouncementCursor(value.cursor))
      )
    if (action === 'resolve')
      return (
        exact(value, ['action', 'version', 'platform', 'id', 'scope', 'linkId']) &&
        !!announcementVersion(value.version) &&
        announcementPlatforms.includes(value.platform as AnnouncementPlatform) &&
        uuid(value.id) &&
        uuid(value.linkId) &&
        ['global', 'business'].includes(String(value.scope))
      )
    if (
      !['adminList', 'save', 'pause'].includes(String(action)) ||
      !['global', 'business'].includes(String(value.scope)) ||
      (value.scope === 'global' ? value.business !== null : !announcementBusiness(value.business))
    )
      return false
    if (action === 'adminList')
      return (
        exact(value, ['action', 'scope', 'business', ...('cursor' in value ? ['cursor'] : [])]) &&
        (!('cursor' in value) || uuid(value.cursor))
      )
    if (
      !uuid(value.id) ||
      !Number.isSafeInteger(value.expectedRevision) ||
      Number(value.expectedRevision) < 0
    )
      return false
    if (action === 'pause')
      return (
        exact(value, ['action', 'scope', 'business', 'id', 'expectedRevision']) &&
        Number(value.expectedRevision) > 0
      )
    return (
      exact(value, ['action', 'scope', 'business', 'id', 'expectedRevision', 'announcement']) &&
      !!validateAnnouncementData(value.announcement)
    )
  } catch {
    return false
  }
}
export function isAnnouncementRequest(body?: string): boolean {
  try {
    const p = JSON.parse(body ?? '')
    return object(p) && exact(p, ['data']) && validAnnouncementRequest(p.data)
  } catch {
    return false
  }
}
