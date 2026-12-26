import { test } from 'node:test'
import assert from 'node:assert/strict'
import { desktopAnnouncements, announcementPath } from './announcements.mjs'
import { announcementOwner } from './announcement-domain.mjs'
import { id, data, stored, fixture } from '../scripts/fixtures/announcements.mjs'
const list = (extra = {}) => ({
  action: 'list',
  version: '5.0.0-alpha.11',
  platform: 'darwin',
  ...extra,
})
test('public read/resolve respects installed semantic version, schedule and platform-specific links', async () => {
  const f = fixture()
  f.docs.set(`${announcementPath('global')}/${id(1)}`, stored())
  const before = structuredClone([...f.docs])
  const page = await f.call(list())
  assert.equal(page.rows.length, 1)
  assert.equal(page.business, null)
  assert.ok(!('createdBy' in page.rows[0]))
  assert.equal(page.rows[0].revision, 1)
  assert.equal((await f.call(list({ version: '5.0.0-alpha.12' }))).rows.length, 0)
  assert.equal((await f.call(list({ version: '5.0.0-alpha.13' }))).rows.length, 0)
  assert.equal((await f.call(list({ version: '5.0.0' }))).rows.length, 0)
  const resolve = {
    action: 'resolve',
    version: '5.0.0-alpha.11',
    platform: 'darwin',
    id: id(1),
    scope: 'global',
    linkId: id(102),
  }
  assert.equal((await f.call(resolve)).url, 'https://example.test/mac.dmg')
  assert.equal(
    (await f.call({ ...resolve, platform: 'win32', linkId: id(101) })).url,
    'https://example.test/windows.exe',
  )
  await assert.rejects(f.call({ ...resolve, linkId: id(101) }), { code: 'not-found' })
  await assert.rejects(f.call({ ...resolve, version: '5.0.0-alpha.12' }), {
    code: 'failed-precondition',
  })
  f.docs.get(`${announcementPath('global')}/${id(1)}`).endsAt = 1000
  await assert.rejects(f.call(resolve), { code: 'failed-precondition' })
  assert.equal(f.writes.length, 0)
  f.docs.get(`${announcementPath('global')}/${id(1)}`).endsAt = null
  assert.deepEqual([...f.docs], before)
})
test('business notices require Auth and saved access; public reads never inspect private collections', async () => {
  const f = fixture()
  for (const club of ['club-a', 'club-b'])
    f.docs.set(
      `${announcementPath('business', club)}/${id(1)}`,
      stored({ kind: 'info', beforeVersion: null, links: [], title: `Private ${club}` }),
    )
  assert.equal((await f.call(list())).rows.length, 0)
  assert.ok(!f.reads.some((p) => p.startsWith('system/')))
  const a = await f.call(list(), 'staff')
  assert.deepEqual(
    a.rows.map((row) => row.title),
    ['Private club-a'],
  )
  assert.equal(a.business, 'club-a')
  const b = await f.call(list(), 'other')
  assert.deepEqual(
    b.rows.map((row) => row.title),
    ['Private club-b'],
  )
  await assert.rejects(
    f.call({
      action: 'resolve',
      scope: 'business',
      id: id(1),
      linkId: id(101),
      version: '5.0.0-alpha.11',
      platform: 'win32',
    }),
    { code: 'permission-denied' },
  )
})
test('only the fixed owner may create, edit, pause or inspect management records', async () => {
  const f = fixture()
  f.docs.get('users/staff').email = 'matthew@striks.com'
  f.docs.get('users/staff').rank = 'owner'
  const save = {
    action: 'save',
    scope: 'global',
    business: null,
    id: id(1),
    expectedRevision: 0,
    announcement: data(),
  }
  for (const actor of [undefined, 'staff', 'other'])
    await assert.rejects(f.call(save, actor), { code: 'permission-denied' })
  await assert.rejects(f.call({ action: 'adminList', scope: 'global', business: null }, 'staff'), {
    code: 'permission-denied',
  })
  await assert.rejects(
    f.call({ ...save, scope: 'business', business: 'club-b' }, announcementOwner),
    { code: 'permission-denied' },
  )
  assert.equal(f.writes.length, 0)
  const saved = await f.call(save, announcementOwner)
  assert.equal(saved.revision, 1)
  assert.deepEqual(f.writes, [`${announcementPath('global')}/${id(1)}`])
  assert.equal(
    (await f.call({ action: 'adminList', scope: 'global', business: null }, announcementOwner)).rows
      .length,
    1,
  )
  assert.equal(f.docs.get(`users/${announcementOwner}`).version, '99.0.0')
})
test('version-checked save/pause retries are idempotent and preserve creation metadata', async () => {
  const f = fixture(),
    save = {
      action: 'save',
      scope: 'global',
      business: null,
      id: id(1),
      expectedRevision: 0,
      announcement: data(),
    }
  const first = await f.call(save, announcementOwner),
    again = await f.call(save, announcementOwner)
  assert.deepEqual(first, again)
  assert.equal(f.writes.length, 1)
  assert.deepEqual(await f.call({ ...save, expectedRevision: 1 }, announcementOwner), first)
  assert.equal(f.writes.length, 1)
  await assert.rejects(
    f.call({ ...save, announcement: data({ title: 'Other edit' }) }, announcementOwner),
    { code: 'failed-precondition' },
  )
  const edited = await f.call(
    { ...save, expectedRevision: 1, announcement: data({ title: 'New message' }) },
    announcementOwner,
  )
  assert.equal(edited.revision, 2)
  assert.equal(edited.createdAt, first.createdAt)
  const pause = { action: 'pause', scope: 'global', business: null, id: id(1), expectedRevision: 2 }
  const paused = await f.call(pause, announcementOwner)
  assert.equal(paused.revision, 3)
  assert.equal(paused.enabled, false)
  assert.deepEqual(await f.call(pause, announcementOwner), paused)
  assert.equal((await f.call(list())).rows.length, 0)
  assert.ok(f.writes.every((p) => p.startsWith('desktopAnnouncements/global/messages/')))
})
test('scope pagination finds eligible notices after a batch of version-mismatched notices', async () => {
  const f = fixture()
  for (let n = 0; n < 51; n++)
    f.docs.set(
      `${announcementPath('global')}/${id(n)}`,
      stored({ beforeVersion: n < 50 ? '0.0.1' : '5.0.0-alpha.12' }),
    )
  const first = await f.call(list())
  assert.equal(first.rows.length, 0)
  assert.ok(first.cursor.global)
  const second = await f.call(list({ cursor: first.cursor }))
  assert.equal(second.rows.length, 1)
  assert.equal(second.rows[0].id, id(50))
  assert.equal(second.cursor, null)
})
test('drafts and scheduled/expired notices remain hidden; general messages show on current versions', async () => {
  const f = fixture()
  for (const [n, extra] of [
    [1, { enabled: false }],
    [2, { startsAt: 1001 }],
    [3, { endsAt: 1000 }],
    [4, { kind: 'info', beforeVersion: null, links: [] }],
  ])
    f.docs.set(`${announcementPath('global')}/${id(n)}`, stored(extra))
  assert.deepEqual(
    (await f.call(list({ version: '5.0.0-alpha.12' }))).rows.map((r) => r.id),
    [id(4)],
  )
  assert.equal(f.writes.length, 0)
})
test('invalid URLs, missing platform links and unexpected payloads never write data', async () => {
  const f = fixture(),
    save = {
      action: 'save',
      scope: 'global',
      business: null,
      id: id(1),
      expectedRevision: 0,
      announcement: data(),
    }
  for (const url of [
    'javascript:alert(1)',
    'file:///etc/passwd',
    'https://name:password@example.test/download',
    'http://example.test/update',
  ])
    await assert.rejects(
      f.call(
        { ...save, announcement: data({ links: [{ ...data().links[0], platform: 'all', url }] }) },
        announcementOwner,
      ),
      { code: 'invalid-argument' },
    )
  await assert.rejects(
    f.call({ ...save, announcement: data({ links: [data().links[0]] }) }, announcementOwner),
    { code: 'invalid-argument' },
  )
  await assert.rejects(f.call({ ...save, uid: announcementOwner }, 'staff'), {
    code: 'invalid-argument',
  })
  assert.equal(f.writes.length, 0)
})
