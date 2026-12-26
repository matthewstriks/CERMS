import { describe, expect, it, vi } from 'vitest'
import { announcementService } from '../src/main/announcements'
import {
  announcementVisible,
  announcementVersion,
  compareAnnouncementVersions,
  applicableAnnouncementLinks,
  validateAnnouncementData,
  readAnnouncement,
  safeAnnouncementUrl,
  type AnnouncementData,
} from '../src/shared/announcements'
import { allowFirebaseRequest } from '../src/shared/firebase-policy'
const id = '10000000-0000-4000-8000-000000000001',
  linkId = '10000000-0000-4000-8000-000000000002'
const data = (): AnnouncementData => ({
  title: 'New version',
  message: 'Download the update.',
  kind: 'update',
  enabled: true,
  dismissible: false,
  beforeVersion: '5.0.0-alpha.12',
  platforms: ['win32', 'darwin'],
  startsAt: null,
  endsAt: null,
  links: [{ id: linkId, label: 'Download', url: 'https://example.test/download', platform: 'all' }],
})
const record = () => ({
  ...data(),
  id,
  scope: 'global' as const,
  business: null,
  revision: 1,
  createdAt: 1,
  updatedAt: 2,
})
describe('announcement targeting and data validation', () => {
  it('compares semantic prereleases numerically and excludes equal/newer installs', () => {
    expect(compareAnnouncementVersions('5.0.0-alpha.9', '5.0.0-alpha.12')).toBe(-1)
    expect(compareAnnouncementVersions('5.0.0-alpha.12', '5.0.0-beta.1')).toBe(-1)
    expect(compareAnnouncementVersions('5.0.0-rc.1', '5.0.0')).toBe(-1)
    expect(compareAnnouncementVersions('5.0.0+build.2', '5.0.0')).toBe(0)
    expect(announcementVersion('5.0.0-alpha.01')).toBeNull()
    expect(announcementVersion('999999999999999999.0.0')).toBeNull()
    for (const version of ['5.0.0-alpha.12', '5.0.0-alpha.13', '5.0.0', '5.1.0', 'unknown'])
      expect(announcementVisible(data(), version, 'win32', 100)).toBe(false)
    expect(announcementVisible(data(), '5.0.0-alpha.11', 'win32', 100)).toBe(true)
  })
  it('supports general notices, platform links and exact schedule boundaries', () => {
    const d = { ...data(), startsAt: 100, endsAt: 200 }
    expect(announcementVisible(d, '5.0.0-alpha.11', 'darwin', 100)).toBe(true)
    expect(announcementVisible(d, '5.0.0-alpha.11', 'darwin', 200)).toBe(false)
    expect(announcementVisible(d, '5.0.0-alpha.11', 'linux', 150)).toBe(false)
    expect(
      announcementVisible({ ...data(), kind: 'info', beforeVersion: null }, '5.0.0', 'win32'),
    ).toBe(true)
    expect(
      applicableAnnouncementLinks(
        { ...data(), links: [{ ...data().links[0]!, platform: 'darwin' }] },
        'win32',
      ),
    ).toHaveLength(0)
  })
  it('rejects unsafe URLs, arbitrary fields and update notices without suitable download links', () => {
    for (const url of [
      'javascript:alert(1)',
      'data:text/html,x',
      'file:///tmp/update',
      'http://example.test',
      'https://user:password@example.test',
      'https://example.test/\n',
    ])
      expect(safeAnnouncementUrl(url)).toBeNull()
    expect(() => validateAnnouncementData({ ...data(), links: [] })).toThrow('download link')
    expect(() =>
      validateAnnouncementData({ ...data(), links: [{ ...data().links[0], platform: 'win32' }] }),
    ).toThrow('every selected platform')
    expect(() => validateAnnouncementData({ ...data(), privateField: 'x' })).toThrow('fields')
    expect(readAnnouncement({ ...record(), scope: 'business', business: null })).toBeNull()
    expect(readAnnouncement(record())?.message).toBe(data().message)
  })
})
describe('native announcement link bridge', () => {
  it('uses the running app version/platform and re-resolves an announcement before opening HTTPS', async () => {
    const calls: Record<string, unknown>[] = [],
      open = vi.fn().mockResolvedValue(undefined)
    const request = vi.fn(async (_url: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)).data
      calls.push(body)
      return new Response(
        JSON.stringify({
          result:
            body.action === 'resolve'
              ? { url: 'https://example.test/download' }
              : { rows: [record()], business: null, cursor: null },
        }),
      )
    }) as unknown as typeof fetch
    const service = announcementService({
      version: '5.0.0-alpha.11',
      platform: 'darwin',
      request,
      open,
    })
    expect((await service.page()).rows).toHaveLength(1)
    await service.open({ id, scope: 'global', linkId })
    expect(
      calls.every((call) => call.version === '5.0.0-alpha.11' && call.platform === 'darwin'),
    ).toBe(true)
    expect(open).toHaveBeenCalledWith('https://example.test/download')
    await expect(
      service.open({ id, scope: 'global', linkId, url: 'https://arbitrary.test' }),
    ).rejects.toThrow('unavailable')
    expect(open).toHaveBeenCalledTimes(1)
  })
  it('never opens unsafe or unavailable links, or malformed records', async () => {
    const open = vi.fn(),
      request = vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ result: { url: 'file:///tmp/update' } })),
        ) as unknown as typeof fetch
    const service = announcementService({
      version: '5.0.0-alpha.12',
      platform: 'win32',
      request,
      open,
    })
    await expect(service.open({ id, scope: 'global', linkId })).rejects.toThrow('unavailable')
    expect(open).not.toHaveBeenCalled()
    const unavailable = announcementService({
      version: '5.0.0-alpha.12',
      platform: 'win32',
      open,
      request: async () =>
        new Response(JSON.stringify({ error: { status: 'FAILED_PRECONDITION' } }), { status: 400 }),
    })
    await expect(unavailable.open({ id, scope: 'global', linkId })).rejects.toThrow(
      'temporarily unavailable',
    )
    expect(open).not.toHaveBeenCalled()
  })
  it('extends only the fixed callable request allowlist and keeps direct database writes blocked', () => {
    const endpoint = 'https://us-central1-cerms-7af24.cloudfunctions.net/desktopAnnouncements'
    expect(
      allowFirebaseRequest(
        endpoint,
        'POST',
        JSON.stringify({ data: { action: 'list', version: '5.0.0-alpha.11', platform: 'win32' } }),
      ),
    ).toBe(true)
    expect(
      allowFirebaseRequest(
        endpoint,
        'POST',
        JSON.stringify({ data: { action: 'save', url: 'file:///tmp/update' } }),
      ),
    ).toBe(false)
    expect(
      allowFirebaseRequest(
        'https://firestore.googleapis.com/v1/projects/cerms-7af24/databases/cerms/documents:commit',
        'POST',
        JSON.stringify({
          writes: [{ update: { name: 'desktopAnnouncements/global/messages/x' } }],
        }),
      ),
    ).toBe(false)
  })
})
