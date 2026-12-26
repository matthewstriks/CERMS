import { historyFlow } from './history-flow.mjs'
// Focused pagination checks. All Auth, database and callable traffic is synthetic/intercepted.
import { _electron as electron, expect } from 'playwright/test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, copyFile, writeFile, readFile, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { reportQuery, seedReports } from './fixtures/reports.mjs'
import { posFixture, owner as uid, registerId } from './fixtures/pos-server.mjs'
import { membershipProduct } from './fixtures/catalog.mjs'
import { emptyCounts } from './fixtures/registers.mjs'

const messagesOnly = process.argv.includes('--messages-only')
const historyOnly = process.argv.includes('--history-only')
const startupOnly = process.argv.includes('--startup-only')
const workstationOnly = process.argv.includes('--workstation-only')
const notificationsOnly = process.argv.includes('--notifications-only') || workstationOnly
const credentials = Promise.withResolvers()
const recentMembers = Promise.withResolvers()
const controls = { delayActivity: false }
const directory = await mkdtemp(join(tmpdir(), 'cerms-pagination-'))
await mkdir(join(directory, 'resources/branding'), { recursive: true })
await copyFile('resources/branding/icon.png', join(directory, 'resources/branding/icon.png'))
await writeFile(
  join(directory, 'package.json'),
  JSON.stringify({ name: 'pagination-fixture', version: '0.0.0', main: 'bootstrap.cjs' }),
)
await writeFile(
  join(directory, 'bootstrap.cjs'),
  `
const {app,net}=require('electron');
app.commandLine.appendSwitch('host-resolver-rules','MAP * ~NOTFOUND');
const original=app.setPath.bind(app);
app.setPath=(name,value)=>original(name,name==='userData'?${JSON.stringify(join(directory, 'profile'))}:value);
const local=net.fetch.bind(net);
net.fetch=async(url,options)=>String(url).startsWith('file:')?local(url,options):new Response('{}',{status:503});
global.fetch=async()=>new Response('[]');
require(${JSON.stringify(resolve('out/main/index.js'))});
`,
)
const fixture = posFixture(),
  docs = fixture.docs,
  club = 'club-a',
  email = 'pagination@example.test'
await seedReports({ fixture, uid, club, registerId })
const receipt = structuredClone([...docs].find(([p]) => p.startsWith(`system/${club}/sales/`))[1])
for (const [path] of docs)
  if (
    /^(members|activity|orders)\//.test(path) ||
    path.startsWith(`system/${club}/sales/`) ||
    path.startsWith(`system/${club}/products/`) ||
    path.startsWith(`system/${club}/registers/`)
  )
    docs.delete(path)
docs.delete(`system/${club}/registerOwners/${uid}`)
const now = Date.now(),
  base = 'projects/cerms-7af24/databases/cerms/documents',
  stamp = '2026-11-18T12:00:00Z'
const uuid = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const key = (n) => String(n).padStart(3, '0')
for (let n = 0; n < 105; n++) {
  docs.set(`members/m${key(n)}`, {
    access: club,
    name: `Member ${key(n)}`,
    fname: 'Member',
    lname: key(n),
    id_number: 1000 + n,
    membership_type: 'Annual',
    id_expiration: Math.floor(now / 1000) + 86400 * 365,
    dna: false,
    creation_time: { timestampValue: new Date(now - n * 1000).toISOString() },
    notes: [],
  })
  docs.set(`activity/v${key(n)}`, {
    access: club,
    memberID: 'm000',
    timeIn: { timestampValue: new Date(now - n * 1000).toISOString() },
    timeOut: null,
    lockerRoomStatus: [true, `L-${n}`, 'Locker'],
  })
  docs.set(`orders/o${key(n)}`, {
    access: club,
    customerID: 'm000',
    timestamp: { timestampValue: new Date(now - n * 1000).toISOString() },
    paymentMethod: [0, 0, 10],
    total: [10, 0, 10],
  })
  docs.set(`system/${club}/categories/c${key(n)}`, {
    name: `Category ${key(n)}`,
    desc: 'Sample category',
    color: '#276742',
    version: 1,
  })
  docs.set(`system/${club}/products/p${key(n)}`, {
    ...membershipProduct(),
    name: `Product ${key(n)}`,
    membership: false,
    cat: `c${key(n)}`,
    favorite: n < 70,
  })
  docs.set(`system/${club}/sales/${uuid(n)}`, {
    ...structuredClone(receipt),
    receiptNumber: uuid(n),
    createdAt: { timestampValue: new Date(now - n * 1000).toISOString() },
    customerName: `Customer ${key(n)}`,
    lines: receipt.lines.map((l) => ({ ...l, productId: `p${key(n)}`, name: `Product ${key(n)}` })),
  })
  docs.set(`system/${club}/registers/${uuid(1000 + n)}`, {
    schemaVersion: 1,
    status: 'closed',
    ownerUid: `staff${n}`,
    ownerName: `Staff ${key(n)}`,
    openingCounts: emptyCounts(),
    openingTotalCents: 0,
    openedAt: { timestampValue: new Date(now - 86400000 - n * 1000).toISOString() },
    closingCounts: emptyCounts(),
    closingTotalCents: 0,
    closedAt: { timestampValue: new Date(now - n * 1000).toISOString() },
    closeNote: '',
  })
}
if (historyOnly) {
  for (const [path] of docs) if (path.startsWith('activity/')) docs.delete(path)
  for (let n = 0; n < 320; n++)
    docs.set(`activity/h${String(n).padStart(5, '0')}`, {
      access: club,
      memberID: `m${key(n % 105)}`,
      active: false,
      timeIn: { timestampValue: new Date(now - 86400000 - n * 1000).toISOString() },
      checkedOutAt: { timestampValue: new Date(now - n * 1000).toISOString() },
      lockerRoomStatus: [
        false,
        n >= 100 && n < 205 ? (n % 2 ? '#50' : 50) : '150',
        'Hourly rental',
        'hourly',
        Math.floor(now / 1000) - 86400,
        Math.floor(now / 1000),
      ],
    })
  Object.assign(docs.get('activity/h00101'), {
    memberID: 'deleted',
    memberName: 'Saved Original Name',
    memberNumber: '101',
  })
  Object.assign(docs.get('activity/h00102'), { memberID: 'former', orderId: uuid(7777) })
  docs.set(`system/${club}/sales/${uuid(7777)}`, {
    ...structuredClone(receipt),
    members: [{ id: 'former', name: 'Saved Receipt Name', number: '102' }],
  })
  Object.assign(docs.get('activity/h00103'), { memberID: 'foreign' })
  docs.set('members/foreign', { access: 'other', name: 'Private Foreign Name' })
  Object.assign(docs.get('activity/h00104'), { memberID: 'missing' })
  docs.get('activity/h00250').lockerRoomStatus = [
    false,
    '50',
    'Hourly rental premium',
    'premium',
    0,
    0,
  ]
}
const accounts = Array.from({ length: 105 }, (_, n) => ({
  uid: `staff${key(n)}`,
  name: `Staff ${key(n)}`,
  email: `staff${n}@example.test`,
  club,
  profileVersion: '1',
}))
const notes = Array.from({ length: 105 }, (_, n) => ({
  id: uuid(n),
  kind: 'note',
  text: `Sample note ${key(n)}`,
  actorName: 'Sample Staff',
  actorUid: uid,
  createdAt: now - n * 1000,
}))
const files = Array.from({ length: 105 }, (_, n) => ({
  id: uuid(n),
  name: `File ${key(n)}.pdf`,
  size: 1024,
  contentType: 'application/pdf',
  uploadedBy: 'Sample Staff',
  createdAt: now - n * 1000,
  viewable: true,
}))
const codes = Array.from({ length: 105 }, (_, n) => ({
  rule: {
    code: `CODE${key(n)}`,
    name: `Code ${key(n)}`,
    kind: 'amount',
    value: 100,
    active: true,
    maxUses: null,
  },
  version: 1,
  usedCount: 0,
  archived: false,
}))
const encode = (value) =>
  value === null
    ? { nullValue: null }
    : typeof value === 'string'
      ? { stringValue: value }
      : typeof value === 'boolean'
        ? { booleanValue: value }
        : typeof value === 'number'
          ? Number.isInteger(value)
            ? { integerValue: String(value) }
            : { doubleValue: value }
          : Array.isArray(value)
            ? { arrayValue: { values: value.map(encode) } }
            : value.timestampValue
              ? value
              : {
                  mapValue: {
                    fields: Object.fromEntries(
                      Object.entries(value).map(([k, v]) => [k, encode(v)]),
                    ),
                  },
                }
const document = (path) => ({
  name: `${base}/${path}`,
  fields: Object.fromEntries(Object.entries(docs.get(path)).map(([k, v]) => [k, encode(v)])),
  createTime: stamp,
  updateTime: stamp,
})
const fixtureToken = (uid, email) =>
  'eyJhbGciOiJSUzI1NiJ9.' +
  Buffer.from(
    JSON.stringify({
      sub: uid,
      user_id: uid,
      email,
      email_verified: true,
      aud: 'cerms-7af24',
      iss: 'https://securetoken.google.com/cerms-7af24',
      iat: Math.floor(now / 1000),
      exp: Math.floor(now / 1000) + 3600,
      auth_time: Math.floor(now / 1000),
      firebase: { sign_in_provider: 'password' },
    }),
  ).toString('base64url') +
  '.fixture'
const secondEmail = 'second@example.test'
let staffUid = uid,
  staffEmail = email
if (notificationsOnly)
  docs.set('users/second', { uid: 'second', access: club, displayName: 'Second' })
if (workstationOnly) {
  docs.set(`system/${club}/staffPermissions/second`, {
    permissions: {
      processSales: true,
      editMembers: false,
      deleteMembers: false,
      manageProducts: false,
      openRegisters: true,
      closeRegisters: true,
    },
  })
  for (let i = 0; i < 55; i++)
    docs.set('activity/wake' + key(i), {
      access: club,
      active: true,
      memberID: 'm001',
      lockerRoomStatus: [
        true,
        1,
        'Locker',
        'staff',
        Math.floor(now / 1000),
        Math.floor(now / 1000) + 300,
      ],
    })
}
const env = { ...process.env, ELECTRON_RENDERER_URL: '' }
delete env.ELECTRON_RUN_AS_NODE
let app,
  blockedMutations = 0
const queries = []
const messageReads = []
const messageRows = Array.from({ length: 105 }, (_, n) => ({
  id: uuid(4000 + n),
  sequence: n + 1,
  senderUid: 'alice',
  senderName: 'Alice',
  text: `History message ${key(n)}`,
  sentAt: now + n,
}))
const chats = Array.from({ length: 105 }, (_, n) => ({
  id: (2000 + n).toString(16).padStart(64, '0'),
  participantUids: [uid, `staff${key(n)}`],
  participantNames: { [uid]: 'Sample Staff', [`staff${key(n)}`]: `Staff ${key(n)}` },
  updatedAt: now - n,
  lastSequence: n === 0 ? 105 : 0,
  lastMessage: n === 0 ? messageRows.at(-1) : null,
  readBy: { [uid]: { sequence: 0, readAt: null, name: 'Sample Staff' } },
}))
const messagingSource = await readFile('scripts/fixtures/messaging-module.mjs', 'utf8')
try {
  app = await electron.launch({ args: [directory, '--mute-audio'], env, timeout: 20000 })
  if (startupOnly || notificationsOnly) {
    const admissions = await readFile('scripts/fixtures/admissions-module.mjs', 'utf8')
    await app
      .context()
      .route('cerms://app/assets/firebase-admissions-*.js', (route) =>
        route.fulfill({ contentType: 'text/javascript', body: admissions }),
      )
  }
  await app.context().route('cerms://app/assets/firebase-messaging-*.js', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: messagingSource.replace(
        'const r = await fetch(endpoint, {',
        'window.__paginationMessageCalls ??= []; window.__paginationMessageCalls.push(data); const r = await fetch(endpoint, {',
      ),
    }),
  )
  const page = await app.firstWindow()
  const network = notificationsOnly ? page : app.context()
  await network.route('https://**/*', async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      body = request.postData() ? request.postDataJSON() : {}
    const reply = (value) =>
      route.fulfill({ contentType: 'application/json', body: JSON.stringify(value) })
    if (notificationsOnly && url.hostname === 'securetoken.googleapis.com')
      return reply({
        access_token: fixtureToken(staffUid, staffEmail),
        expires_in: '3600',
        refresh_token: 'synthetic-refresh',
        user_id: staffUid,
      })
    if (url.hostname === 'identitytoolkit.googleapis.com') {
      if (startupOnly && url.pathname.endsWith(':signInWithPassword')) await credentials.promise
      if (url.pathname.endsWith(':signInWithPassword')) {
        if (workstationOnly && body.password !== 'synthetic-password')
          return route.fulfill({ status: 400, json: { error: { message: 'INVALID_PASSWORD' } } })
        const second = notificationsOnly && body.email === secondEmail
        staffUid = second ? 'second' : uid
        staffEmail = second ? secondEmail : email
        return reply({
          localId: staffUid,
          email: staffEmail,
          idToken: fixtureToken(staffUid, staffEmail),
          refreshToken: 'synthetic-refresh',
          expiresIn: '3600',
        })
      }
      if (url.pathname.endsWith(':lookup'))
        return reply({
          users: [
            {
              localId: staffUid,
              email: staffEmail,
              emailVerified: true,
              displayName: 'Sample Staff',
              providerUserInfo: [
                { providerId: 'password', email: staffEmail, federatedId: staffEmail },
              ],
            },
          ],
        })
    }
    if (url.hostname === 'firestore.googleapis.com') {
      if (
        workstationOnly &&
        url.pathname.endsWith(':batchGet') &&
        body.documents.some((path) => path.endsWith('/staffPermissions/second'))
      ) {
        controls.permissionReads = (controls.permissionReads ?? 0) + 1
        if (controls.denyRefresh)
          return route.fulfill({
            status: 403,
            json: { error: { status: 'PERMISSION_DENIED', message: 'Synthetic failure' } },
          })
      }
      if (url.pathname.includes('/Listen/')) return route.abort()
      assert.ok(url.pathname.startsWith('/v1/' + base), 'Only named cerms is allowed')
      if (url.pathname.endsWith(':batchGet'))
        return reply(
          body.documents.map((name) =>
            docs.has(name.slice(base.length + 1))
              ? { found: document(name.slice(base.length + 1)) }
              : { missing: name, readTime: stamp },
          ),
        )
      if (url.pathname.endsWith(':runQuery')) {
        queries.push(body.structuredQuery)
        if (startupOnly && body.structuredQuery.from[0].collectionId === 'members')
          await recentMembers.promise
        if (controls.delayActivity && body.structuredQuery.from[0].collectionId === 'activity')
          await new Promise((resolve) => setTimeout(resolve, 2000))
        assert.ok(body.structuredQuery.limit <= 50, 'Database queries must be bounded to 50')
        const tail = url.pathname.slice(('/v1/' + base).length).replace(/:runQuery$/, '')
        const parent = tail ? tail.slice(1) + '/' : ''
        return reply(
          reportQuery(docs, body, base, parent).map((path) => ({
            document: document(path),
            readTime: stamp,
          })),
        )
      }
      if (request.method() === 'GET') {
        const path = url.pathname.slice(('/v1/' + base + '/').length)
        return docs.has(path)
          ? reply(document(path))
          : route.fulfill({
              status: 404,
              contentType: 'application/json',
              body: '{"error":{"status":"NOT_FOUND"}}',
            })
      }
      blockedMutations++
      return route.abort()
    }
    if (url.hostname.endsWith('cloudfunctions.net')) {
      if (
        notificationsOnly &&
        url.pathname.endsWith('/accountSettings') &&
        body.data.action === 'get'
      )
        return reply({
          result: {
            displayName: 'Sample Staff',
            profileEmail: staffEmail,
            email: staffEmail,
            emailVerified: true,
            version: '1',
          },
        })
      if (
        notificationsOnly &&
        url.pathname.endsWith('/inventoryEmailSettings') &&
        body.data.action === 'get'
      )
        return reply({ result: { enabled: false, revision: 0, recipients: [] } })
      if (
        (startupOnly || notificationsOnly) &&
        url.pathname.endsWith('/desktopAnnouncements') &&
        ['list', 'adminList'].includes(body.data.action)
      )
        return reply({ result: { rows: [], nextCursor: null } })
      const d = body.data ?? {},
        offset = Number(d.cursor?.slice(-12) ?? 0)
      if (url.pathname.endsWith('/staffMessaging')) {
        if (d.action === 'directory') {
          const start = Number(d.cursor ?? 0)
          return reply({
            result: {
              staff: accounts.slice(start, start + 50),
              nextCursor: start + 50 < accounts.length ? String(start + 50) : null,
            },
          })
        }
        if (d.action === 'read') {
          messageReads.push(d.messageId)
          return reply({ result: {} })
        }
        if (d.action === 'search') {
          const matches = messageRows
              .filter(
                (m) =>
                  (d.before === null || m.sequence < d.before) &&
                  m.text.toLowerCase().includes(d.query.toLowerCase()),
              )
              .reverse(),
            page = matches.slice(0, 50)
          return reply({
            result: {
              messages: page,
              nextBefore: matches.length > 50 ? page.at(-1).sequence : null,
            },
          })
        }
      }
      if (url.pathname.endsWith('/manageStaffAccounts') && d.action === 'list') {
        const start = Number(d.cursor ?? 0),
          end = start + 50
        return reply({
          result: {
            rows: accounts.slice(start, end),
            more: end < accounts.length,
            cursor: end < accounts.length ? String(end) : null,
          },
        })
      }
      if (url.pathname.endsWith('/memberNotes') && d.action === 'list')
        return reply({
          result: {
            name: 'Member 000',
            dna: false,
            tagged: false,
            revision: 1,
            notes: notes.slice(offset, offset + 50),
            nextCursor: offset + 50 < notes.length ? uuid(offset + 50) : null,
          },
        })
      if (url.pathname.endsWith('/memberFiles') && d.action === 'list')
        return reply({
          result: {
            rows: files.slice(offset, offset + 50),
            more: offset + 50 < files.length,
            cursor: offset + 50 < files.length ? uuid(offset + 50) : null,
          },
        })
      if (url.pathname.endsWith('/discountCodes') && d.action === 'list') {
        const start = d.cursor ? Number(d.cursor.slice(4)) + 1 : 0,
          end = start + 50
        return reply({
          result: {
            rows: codes.slice(start, end),
            more: end < codes.length,
            cursor: end < codes.length ? codes[end - 1].rule.code : null,
          },
        })
      }
      blockedMutations++
      return route.abort()
    }
    return route.abort()
  })
  if (notificationsOnly) {
    await app.evaluate(({ Notification }) => {
      globalThis.banners = []
      Notification.isSupported = () => true
      const show = function () {
        globalThis.banners.push(this)
        this.emit('show')
      }
      Notification.prototype.show = show
      Notification.prototype.close = function () {
        this.emit('close')
      }
      if (Notification.prototype.show !== show) throw Error('Notification intercept failed')
    })
  }
  page.setDefaultTimeout(15000)
  await page.evaluate(
    ({ historyOnly, startupOnly, key }) => {
      location.hash = startupOnly ? 'overview' : historyOnly ? 'history' : 'members'
      if (historyOnly) localStorage.setItem(key, 'history-draft-sentinel')
    },
    { historyOnly, startupOnly: startupOnly || notificationsOnly, key: `cerms.pos.${uid}.${club}` },
  )
  await page.getByLabel('Email', { exact: true }).fill(workstationOnly ? secondEmail : email)
  await page.getByLabel('Password', { exact: true }).fill('synthetic-password')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  if (workstationOnly) {
    const { workstationFlow } = await import('./workstation-flow.mjs')
    await workstationFlow({ app, page, docs, club, queries, controls, email, secondEmail })
    assert.equal(blockedMutations, 0)
  } else if (notificationsOnly) {
    const { notificationFlow } = await import('./notification-flow.mjs')
    await notificationFlow({ app, page, uid, email, secondEmail })
    assert.equal(blockedMutations, 0)
  } else if (startupOnly) {
    const { startupFlow } = await import('./startup-flow.mjs')
    await startupFlow({ app, page, credentials, recentMembers, queries, docs, uid, email, club })
    assert.equal(blockedMutations, 0, 'Preloading must not invoke mutation endpoints')
  } else if (historyOnly) {
    await historyFlow({ app, page, queries, controls, uid, club })
    assert.equal(blockedMutations, 0, 'History must never invoke mutation endpoints')
  } else {
    const go = async (route, title) => {
      await page.evaluate((route) => {
        location.hash = route
      }, route)
      await expect(page.getByRole('heading', { name: title, exact: true, level: 1 })).toBeVisible()
    }
    if (!messagesOnly) {
      await expect(page.locator('main table tbody tr')).toHaveCount(50)
      await page.getByRole('button', { name: 'Next page', exact: true }).click()
      await expect(page.getByRole('button', { name: 'View Member 050', exact: true })).toBeVisible()
      await expect(page.locator('main table tbody tr')).toHaveCount(50)
      await page.getByRole('button', { name: 'Next page', exact: true }).click()
      await expect(page.locator('main table tbody tr')).toHaveCount(5)
      await expect(page.getByRole('button', { name: 'Next page', exact: true })).toBeDisabled()
      await page.getByRole('button', { name: 'Previous page', exact: true }).click()
      await page.getByRole('button', { name: 'Previous page', exact: true }).click()
      await page.getByRole('button', { name: 'View Member 000', exact: true }).click()
      const detail = page.getByRole('dialog')
      await expect(detail.locator('.member-note')).toHaveCount(50)
      await detail.getByRole('button', { name: 'Next member notes page', exact: true }).click()
      await expect(detail.locator('.member-note')).toHaveCount(50)
      await detail.getByRole('button', { name: 'Next member notes page', exact: true }).click()
      await expect(detail.locator('.member-note')).toHaveCount(5)
      await expect(detail.locator('.member-files > li')).toHaveCount(50)
      await detail.getByRole('button', { name: 'Next member files page', exact: true }).click()
      await expect(detail.locator('.member-files > li')).toHaveCount(50)
      await detail.getByRole('button', { name: 'Next member files page', exact: true }).click()
      await expect(detail.locator('.member-files > li')).toHaveCount(5)
      await detail.getByRole('button', { name: 'Member history', exact: true }).click()
      await expect(detail.locator('table tbody tr')).toHaveCount(100)
      await detail.getByRole('button', { name: 'Next visit history page', exact: true }).click()
      await expect(detail.locator('table').first().locator('tbody tr')).toHaveCount(50)
      await expect(detail.locator('table').first()).toContainText('L-50')
      await detail.getByRole('button', { name: 'Next visit history page', exact: true }).click()
      await expect(detail.locator('table').first().locator('tbody tr')).toHaveCount(5)
      await expect(detail.locator('table').last().locator('tbody tr')).toHaveCount(50)
      await detail.getByRole('button', { name: 'Next order history page', exact: true }).click()
      await expect(detail.locator('table').last()).toContainText('o050')
      await detail.getByRole('button', { name: 'Close member details', exact: true }).click()
      async function checkTable(label, selector = 'main table tbody tr') {
        await expect(page.locator(selector)).toHaveCount(50)
        await page.getByRole('button', { name: `Next ${label} page`, exact: true }).click()
        await expect(
          page.getByRole('group', { name: `${label} pagination`, exact: true }),
        ).toContainText('Page 2')
        await expect(page.locator(selector)).toHaveCount(50)
        await page.getByRole('button', { name: `Next ${label} page`, exact: true }).click()
        await expect(page.locator(selector)).toHaveCount(5)
        await page.getByRole('button', { name: `Previous ${label} page`, exact: true }).click()
        await expect(page.locator(selector)).toHaveCount(50)
      }
      await go('products', 'Products')
      await checkTable('products')
      await page.getByRole('button', { name: 'Categories', exact: true }).click()
      await checkTable('categories')
      await go('history', 'History')
      await checkTable('receipts')
      await page.getByLabel('Search receipts', { exact: true }).fill('Customer 104')
      await expect(page.locator('main table tbody tr')).toHaveCount(1)
      await expect(
        page.getByRole('group', { name: 'receipts pagination', exact: true }),
      ).toContainText('Page 1')
      await page.getByLabel('Search receipts', { exact: true }).fill('')
      await expect(
        page.getByRole('group', { name: 'receipts pagination', exact: true }),
      ).toContainText('Page 1')
      await go('staff', 'Users & permissions')
      await checkTable('staff')
      await go('registers', 'Registers')
      await page.getByRole('button', { name: 'Closed registers', exact: true }).click()
      await checkTable('registers')
      await go('sales', 'Point of sale')
      await expect(page.locator('.pos-favorites .pos-product')).toHaveCount(50)
      await page.getByRole('button', { name: 'Next favorite products page', exact: true }).click()
      await expect(page.locator('.pos-favorites .pos-product')).toHaveCount(20)
      await page.getByRole('button', { name: 'Discount codes', exact: true }).click()
      await checkTable('discount codes')
    }
    await page.evaluate(
      ({ chats, messageRows }) => {
        window.__messagingFixture = { chats, messages: { [chats[0].id]: messageRows } }
        window.dispatchEvent(new Event('messaging-fixture'))
      },
      { chats, messageRows },
    )
    await go('messages', 'Messages')
    await app.evaluate(({ app, BrowserWindow }) => {
      app.focus({ steal: true })
      const window = BrowserWindow.getAllWindows().find((w) =>
        w.webContents.getURL().includes('/index.html'),
      )
      window.show()
      window.focus()
    })
    await expect(page.locator('.conversation-row')).toHaveCount(50)
    await page.getByRole('button', { name: 'Next conversations page', exact: true }).click()
    await expect(page.locator('.conversation-row')).toHaveCount(50)
    await page.getByRole('button', { name: 'Next conversations page', exact: true }).click()
    await expect(page.locator('.conversation-row')).toHaveCount(5)
    await page.getByRole('button', { name: 'Previous conversations page', exact: true }).click()
    await page.getByRole('button', { name: 'Previous conversations page', exact: true }).click()
    await page
      .getByRole('button', { name: 'Open conversation with Staff 000', exact: true })
      .click()
    await expect(page.locator('.chat-message-wrap')).toHaveCount(50)
    await page.getByRole('button', { name: 'Next messages page', exact: true }).click()
    await expect(page.locator('.chat-message-wrap')).toHaveCount(50)
    const incoming = {
      ...messageRows.at(-1),
      id: uuid(5000),
      sequence: 106,
      text: 'Newest incoming message',
    }
    messageRows.push(incoming)
    await page.evaluate((incoming) => {
      window.__messagingFixture.messages[window.__messagingFixture.chats[0].id].push(incoming)
      window.__messagingFixture.chats[0] = {
        ...window.__messagingFixture.chats[0],
        lastSequence: 106,
        lastMessage: incoming,
      }
      window.dispatchEvent(new Event('messaging-fixture'))
    }, incoming)
    await page.waitForTimeout(700)
    assert.ok(
      !messageReads.includes(incoming.id),
      'Browsing an older page must not acknowledge the latest unseen message',
    )
    await page.getByRole('button', { name: 'Previous messages page', exact: true }).click()
    await expect(
      page.getByRole('group', { name: 'messages pagination', exact: true }),
    ).toContainText('Page 1')
    await page.locator('.chat-history').evaluate((node) => {
      node.scrollTop = node.scrollHeight
      node.dispatchEvent(new Event('scroll'))
      window.dispatchEvent(new Event('focus'))
    })
    await expect
      .poll(() => messageReads.includes(incoming.id))
      .toBe(true)
      .catch(async (error) => {
        console.log(
          'Synthetic read check state',
          await page.evaluate(() => ({
            focused: document.hasFocus(),
            visibility: document.visibilityState,
            historyBottom: (() => {
              const n = document.querySelector('.chat-history')
              return n.scrollHeight - n.scrollTop - n.clientHeight
            })(),
            alerts: [...document.querySelectorAll('.chat-notice')].map((n) => n.textContent),
            calls: window.__paginationMessageCalls,
            page: document.querySelector('[aria-label="messages pagination"]')?.textContent,
          })),
          { messageReads },
        )
        throw error
      })
    await page.getByLabel('Search this conversation', { exact: true }).fill('History message')
    await page.getByRole('button', { name: 'Search messages', exact: true }).click()
    await expect(page.locator('.chat-message-wrap')).toHaveCount(50)
    await page.getByRole('button', { name: 'Next message search page', exact: true }).click()
    await expect(page.locator('.chat-message-wrap')).toHaveCount(50)
    await page.getByRole('button', { name: 'Next message search page', exact: true }).click()
    await expect(page.locator('.chat-message-wrap')).toHaveCount(5)
    await page.getByRole('button', { name: 'New conversation', exact: true }).click()
    const directoryDialog = page.getByRole('dialog', {
      name: 'New staff conversation',
      exact: true,
    })
    await expect(directoryDialog.locator('.staff-choice')).toHaveCount(50)
    await directoryDialog
      .getByRole('button', { name: 'Next staff directory page', exact: true })
      .click()
    await expect(directoryDialog.locator('.staff-choice')).toHaveCount(50)
    await directoryDialog
      .getByRole('button', { name: 'Next staff directory page', exact: true })
      .click()
    await expect(directoryDialog.locator('.staff-choice')).toHaveCount(5)
    await directoryDialog.getByRole('button', { name: 'Cancel', exact: true }).click()
    await page.screenshot({ path: join(tmpdir(), 'cerms-pagination.png') })
    const opening = app.waitForEvent('window')
    await page.getByRole('button', { name: 'Staff training', exact: true }).click()
    const training = await opening
    await expect(
      training.getByRole('heading', { name: 'Overview', exact: true, level: 1 }),
    ).toBeVisible()
    await training.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const request = indexedDB.open('cerms5-training', 1)
          request.onerror = () => reject(request.error)
          request.onsuccess = () => {
            const db = request.result,
              tx = db.transaction('practice', 'readwrite'),
              store = tx.objectStore('practice'),
              read = store.get('current')
            read.onsuccess = () => {
              const state = read.result
              state.members = [
                ...state.members,
                ...Array.from({ length: 101 }, (_, n) => ({
                  ...state.members[0],
                  id: `practice-${n}`,
                  name: `Practice member ${n}`,
                  number: 2000 + n,
                })),
              ]
              state.sales = Array.from({ length: 105 }, (_, n) => ({
                ...state.sales[0],
                id: `practice-sale-${n}`,
              }))
              store.put(state, 'current')
            }
            tx.oncomplete = () => {
              db.close()
              resolve(null)
            }
            tx.onerror = () => reject(tx.error)
          }
        }),
    )
    await training.reload()
    await training
      .getByRole('navigation')
      .getByRole('button', { name: 'Members', exact: true })
      .click()
    await expect(training.locator('main table tbody tr')).toHaveCount(50)
    await training.getByRole('button', { name: 'Next practice members page', exact: true }).click()
    await expect(training.locator('main table tbody tr')).toHaveCount(50)
    await training.getByRole('button', { name: 'Next practice members page', exact: true }).click()
    await expect(training.locator('main table tbody tr')).toHaveCount(5)
    await training
      .getByRole('navigation')
      .getByRole('button', { name: 'History', exact: true })
      .click()
    await expect(training.locator('.training-receipt')).toHaveCount(50)
    await training.getByRole('button', { name: 'Next practice history page', exact: true }).click()
    await expect(training.locator('.training-receipt')).toHaveCount(50)
    await training.getByRole('button', { name: 'Next practice history page', exact: true }).click()
    await expect(training.locator('.training-receipt')).toHaveCount(5)
    await training.getByRole('button', { name: 'Return to live', exact: true }).click()
    assert.equal(blockedMutations, 0, 'List navigation must not invoke mutation endpoints')
    if (!messagesOnly)
      assert.ok(queries.some((q) => q.from[0].collectionId === 'members' && q.startAt))
    if (!messagesOnly)
      assert.ok(queries.some((q) => q.from[0].collectionId === 'activity' && q.startAt))
    console.log(
      messagesOnly
        ? 'Message and training pagination passed: conversations, messages/search, staff directory, unread/read protection, and local training pages. All effects synthetic/intercepted.'
        : 'Pagination passed: 105-result member/catalog/category/staff/sales/register/code/conversation/message/training lists, independent history, notes/files, favorites, staff directory, message search/read protection, backwards navigation, filter resets, and 50-row queries. All remote effects intercepted; no production writes.',
    )
  }
} finally {
  await app?.close()
  await rm(directory, { recursive: true, force: true })
}
