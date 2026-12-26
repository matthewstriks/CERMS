// Shared live screens with disposable sign-in fixtures and an isolated local practice partition.
import { _electron as electron, expect } from 'playwright/test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, copyFile, writeFile, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
const directory = await mkdtemp(join(tmpdir(), 'cerms-training-live-ui-'))
await mkdir(join(directory, 'resources/branding'), { recursive: true })
await copyFile('resources/branding/icon.png', join(directory, 'resources/branding/icon.png'))
await writeFile(
  join(directory, 'package.json'),
  JSON.stringify({ name: 'training-fixture', version: '0.0.0', main: 'bootstrap.cjs' }),
)
await writeFile(
  join(directory, 'bootstrap.cjs'),
  `
const {app,net}=require('electron');const set=app.setPath.bind(app);app.setPath=(name,value)=>set(name,name==='userData'?${JSON.stringify(join(directory, 'profile'))}:value);
const local=net.fetch.bind(net);net.fetch=async(url,options)=>String(url).startsWith('file:')?local(url,options):new Response('{}',{status:503});global.fetch=async()=>new Response('[]');require(${JSON.stringify(resolve('out/main/index.js'))});
`,
)
const employee = process.argv.includes('--employee'),
  track = employee ? 'employee' : 'management'
let uid = employee ? 'synthetic-training-staff' : 'c7D7AH07kgXmjn8tSiOgzHscLZ12'
const email = 'trainee@example.test',
  base = 'projects/cerms-7af24/databases/cerms/documents'
const encode = (v) =>
  typeof v === 'string'
    ? { stringValue: v }
    : typeof v === 'boolean'
      ? { booleanValue: v }
      : {
          mapValue: {
            fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, encode(x)])),
          },
        }
const token = () => {
  const now = Math.floor(Date.now() / 1000)
  return (
    'eyJhbGciOiJSUzI1NiJ9.' +
    Buffer.from(
      JSON.stringify({
        sub: uid,
        user_id: uid,
        email,
        email_verified: true,
        aud: 'cerms-7af24',
        iss: 'https://securetoken.google.com/cerms-7af24',
        iat: now,
        exp: now + 3600,
        auth_time: now,
        firebase: { sign_in_provider: 'password' },
      }),
    ).toString('base64url') +
    '.fixture'
  )
}
const profile = () => ({ uid, displayName: 'Synthetic Trainee', email, access: 'dev' })
const env = { ...process.env, ELECTRON_RENDERER_URL: '' }
delete env.ELECTRON_RUN_AS_NODE
let app,
  practice,
  remoteMutations = 0
const errors = [],
  trainingRequests = []
async function login(main) {
  await main.getByLabel('Email', { exact: true }).fill(email)
  await main.getByLabel('Password', { exact: true }).fill('synthetic-password')
  await main.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(main.getByRole('heading', { level: 1 })).toBeVisible()
}
try {
  app = await electron.launch({ args: [directory, '--mute-audio'], env, timeout: 20000 })
  await app.context().route('https://**/*', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      body = req.postData() ? req.postDataJSON() : {}
    const reply = (result) =>
      route.fulfill({ contentType: 'application/json', body: JSON.stringify(result) })
    if (url.hostname === 'identitytoolkit.googleapis.com') {
      if (url.pathname.endsWith(':signInWithPassword'))
        return reply({
          localId: uid,
          email,
          idToken: token(),
          refreshToken: 'synthetic-refresh',
          expiresIn: '3600',
        })
      if (url.pathname.endsWith(':lookup'))
        return reply({
          users: [
            {
              localId: uid,
              email,
              emailVerified: true,
              displayName: 'Synthetic Trainee',
              providerUserInfo: [{ providerId: 'password', email, federatedId: email }],
            },
          ],
        })
    }
    if (url.hostname === 'securetoken.googleapis.com')
      return reply({
        user_id: uid,
        id_token: token(),
        access_token: token(),
        refresh_token: 'synthetic-refresh',
        expires_in: '3600',
      })
    if (url.hostname === 'firestore.googleapis.com') {
      assert.ok(
        url.pathname.startsWith('/v1/' + base) || url.pathname.includes('/Listen/'),
        'Only named cerms reads',
      )
      if (url.pathname.includes('/Listen/')) return route.abort()
      if (url.pathname.endsWith(':batchGet'))
        return reply(
          body.documents.map((name) => {
            const path = name.slice(base.length + 1),
              value =
                path === 'users/' + uid
                  ? profile()
                  : path === `system/dev/staffPermissions/${uid}`
                    ? {
                        permissions: {
                          processSales: true,
                          openRegisters: true,
                          closeRegisters: true,
                          editMembers: false,
                          deleteMembers: false,
                          manageProducts: false,
                        },
                      }
                    : null
            return value
              ? {
                  found: {
                    name,
                    fields: Object.fromEntries(
                      Object.entries(value).map(([k, v]) => [k, encode(v)]),
                    ),
                    createTime: '2026-11-18T12:00:00Z',
                    updateTime: '2026-11-18T12:00:00Z',
                  },
                }
              : { missing: name, readTime: '2026-11-18T12:00:00Z' }
          }),
        )
      if (url.pathname.endsWith(':runQuery')) return reply([])
      remoteMutations++
      return route.abort()
    }
    if (url.hostname.endsWith('cloudfunctions.net')) {
      const d = body.data ?? {}
      if (url.pathname.endsWith('/accountSettings') && d.action === 'get')
        return reply({
          result: {
            displayName: 'Synthetic Trainee',
            profileEmail: email,
            email,
            emailVerified: true,
            version: 'fixture',
          },
        })
      if (url.pathname.endsWith('/inventoryEmailSettings') && d.action === 'get')
        return reply({ result: { enabled: false, recipients: [], revision: 0 } })
      if (url.pathname.endsWith('/desktopAnnouncements') && d.action === 'adminList')
        return reply({ result: { rows: [], more: false, cursor: null } })
      if (url.pathname.endsWith('/staffMessaging') && d.action === 'directory')
        return reply({ result: { staff: [], nextCursor: null } })
      remoteMutations++
      return route.abort()
    }
    return route.abort()
  })
  const main = await app.firstWindow()
  main.setDefaultTimeout(15000)
  await main.evaluate(() => {
    location.hash = 'members'
    localStorage.setItem('training-live-draft-sentinel', 'preserve-me')
  })
  await login(main)
  async function enter(fromSettings = false) {
    const opening = app.waitForEvent('window')
    await main
      .getByRole('button', {
        name: fromSettings ? 'Start staff training' : 'Staff training',
        exact: true,
      })
      .click()
    practice = await opening
    practice.setDefaultTimeout(15000)
    practice.on('pageerror', (e) => errors.push(e.message))
    practice.on('request', (r) => {
      if (/^https?:/.test(r.url())) trainingRequests.push(r.url())
    })
    await expect(
      practice.getByText(employee ? 'EMPLOYEE TRAINING' : 'MANAGER / OWNER TRAINING', {
        exact: true,
      }),
    ).toBeVisible()
    await expect(
      practice.getByRole('heading', { level: 1, name: 'Overview', exact: true }),
    ).toBeVisible()
    return practice
  }
  await enter()
  assert.equal(
    await practice.evaluate(() => localStorage.getItem('training-live-draft-sentinel')),
    null,
  )
  const boundary = await app.evaluate(async ({ BrowserWindow, session, net, Menu }) => {
    const w = BrowserWindow.getAllWindows().find((w) =>
      w.webContents.getURL().includes('/training.html'),
    )
    const prefs = w.webContents.getLastWebPreferences()
    const blocked = await new Promise((resolve) => {
      const r = net.request({
        url: 'https://training-boundary.invalid/probe',
        session: w.webContents.session,
      })
      r.on('error', (e) => resolve(e.message))
      r.on('response', () => resolve('unexpected response'))
      r.end()
    })
    return {
      persistent: w.webContents.session.isPersistent(),
      separate: w.webContents.session !== session.defaultSession,
      preload: prefs.preload,
      node: prefs.nodeIntegration,
      sandbox: prefs.sandbox,
      hiddenLive: BrowserWindow.getAllWindows().some((x) => x !== w && !x.isVisible()),
      blocked,
      newOrder: Menu.getApplicationMenu().getMenuItemById('new-order').enabled,
    }
  })
  assert.equal(boundary.persistent, false)
  assert.equal(boundary.separate, true)
  assert.ok(!boundary.preload)
  assert.equal(boundary.node, false)
  assert.equal(boundary.sandbox, true)
  assert.equal(boundary.hiddenLive, true)
  assert.match(boundary.blocked, /BLOCKED|ABORTED/)
  assert.equal(boundary.newOrder, false)
  // A console signal by itself must not grant completion.
  await practice.evaluate(() => console.info('cerms.training.completion.request'))
  await practice.getByRole('button', { name: 'Return to live', exact: true }).click()
  await expect(main.getByRole('button', { name: 'Staff training', exact: true })).toBeVisible()
  await enter()
  const proof = () => practice.evaluate(() => window.__cermsTrainingProof())
  const nav = () => practice.getByRole('navigation', { name: 'Main navigation' })
  const go = async (label) => {
    await nav().getByRole('link', { name: label, exact: true }).click()
    await expect(
      practice.getByRole('heading', { level: 1, name: label, exact: true }),
    ).toBeVisible()
  }
  if (employee) {
    for (const label of ['Products', 'Users & permissions', 'Settings'])
      await expect(nav().getByRole('link', { name: label, exact: true })).toHaveCount(0)
  }
  const lessonCount = employee ? 8 : 12
  for (let n = 0; n < lessonCount; n++)
    await practice.getByRole('button', { name: 'Reviewed · Continue', exact: true }).click()
  await expect(
    practice.getByRole('button', { name: new RegExp(`Tab tour ${lessonCount}/${lessonCount}`) }),
  ).toBeVisible()
  await practice.getByRole('button', { name: 'Hide guide', exact: true }).click()
  await go('Registers')
  await practice.getByRole('button', { name: 'Open register', exact: true }).click()
  let dialog = practice.getByRole('dialog', { name: 'Open register', exact: true })
  await dialog.getByLabel('$20 bills', { exact: true }).fill('5')
  await dialog.getByRole('button', { name: 'Open register', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await go('Members')
  const alex = practice.getByRole('row').filter({ hasText: 'Alex Morgan' })
  await alex.getByRole('button', { name: /View/ }).click()
  await expect(practice.getByRole('dialog')).toContainText('Government / state ID')
  await expect.poll(async () => !!(await proof()).documents['training/viewed/alex']).toBe(true)
  await practice.getByRole('dialog').getByRole('button', { name: /Close/ }).first().click()
  await alex.getByRole('button', { name: /Check in/ }).click()
  await expect(practice.locator('.pos-layout')).toBeVisible()
  async function notes() {
    const review = practice.getByRole('dialog', { name: 'Read member notes', exact: true })
    if (await review.count()) {
      await review.getByLabel('I have read these member notes').check()
      await review.getByRole('button', { name: 'Confirm read', exact: true }).click()
    }
  }
  await notes()
  await practice.getByRole('button', { name: 'Locker rental', exact: true }).first().click()
  await practice.getByLabel('Assigned Room/Number for Locker rental', { exact: true }).fill('L-7')
  await practice.getByRole('button', { name: 'Continue to order', exact: true }).click()
  await practice.getByRole('button', { name: 'Bottled water', exact: true }).first().click()
  await practice.screenshot({ path: join(tmpdir(), `cerms-training-${track}-pos.png`) })
  async function pay(amount) {
    await practice.getByRole('button', { name: 'Take payment', exact: true }).click()
    await notes()
    const p = practice.getByRole('dialog', { name: 'Take payment', exact: true })
    await p.getByLabel('Payment amount 1', { exact: true }).fill(amount)
    await p.getByRole('button', { name: 'Complete sale', exact: true }).click()
    const receipt = practice.getByRole('dialog', { name: 'Sale receipt', exact: true })
    await expect(receipt).toBeVisible()
    await receipt.getByRole('button', { name: 'Done', exact: true }).click()
  }
  await pay('25.00')
  await go('Admissions & rentals')
  await practice
    .getByRole('button', {
      name: 'Check out rental for Alex Morgan · Locker rental · L-7',
      exact: true,
    })
    .click()
  dialog = practice.getByRole('dialog')
  await dialog.getByLabel('The rental is completed', { exact: true }).check()
  await dialog.getByLabel('All required items have been returned', { exact: true }).check()
  await dialog.getByRole('button', { name: 'Confirm rental checkout', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  if (!employee) {
    await go('Members')
    await practice.getByRole('button', { name: 'Create membership', exact: true }).click()
    dialog = practice.getByRole('dialog')
    await dialog.getByLabel('First name', { exact: true }).fill('Morgan')
    await dialog.getByLabel('Last name', { exact: true }).fill('Reed')
    await dialog.getByLabel('Date of birth', { exact: true }).fill('1990-01-02')
    await dialog.getByLabel('ID state or type', { exact: true }).selectOption('NY')
    await dialog.getByLabel('ID number', { exact: true }).fill('PRACTICE-MORGAN')
    await dialog.getByLabel('Type of membership', { exact: true }).selectOption('monthly')
    await dialog.screenshot({ path: join(tmpdir(), 'cerms-training-member-form.png') })
    await dialog.getByRole('button', { name: 'Continue to checkout', exact: true }).click()
    await expect(practice.locator('.pos-cart')).toContainText('Monthly membership')
    await pay('20.00')
    await go('Products')
    for (const [kind, name, category] of [
      ['retail', 'Practice water', 'retail'],
      ['membership', 'Practice monthly', 'memberships'],
      ['rental', 'Practice locker', 'rentals'],
    ]) {
      await practice.getByRole('button', { name: 'Create product', exact: true }).click()
      dialog = practice.getByRole('dialog', { name: 'Create product', exact: true })
      await dialog.getByLabel('Product name', { exact: true }).fill(name)
      await dialog.getByRole('combobox', { name: /^Product category/ }).selectOption(category)
      await dialog
        .getByLabel('Price ($)', { exact: true })
        .fill(kind === 'retail' ? '3.00' : kind === 'membership' ? '20.00' : '18.00')
      if (kind !== 'retail')
        await dialog
          .getByRole('checkbox', {
            name: kind === 'membership' ? 'Membership product' : 'Rental product',
            exact: true,
          })
          .check()
      await dialog.getByRole('button', { name: 'Create product', exact: true }).click()
      await expect(dialog).toHaveCount(0)
      await expect(practice.getByText(name, { exact: true })).toBeVisible()
    }
    await go('Users & permissions')
    await practice.getByRole('button', { name: 'Create staff account', exact: true }).click()
    dialog = practice.getByRole('dialog', { name: 'Create staff account', exact: true })
    await dialog.getByLabel('Full name', { exact: true }).fill('Taylor Trainer')
    await dialog.getByLabel('Email', { exact: true }).fill('taylor.training@example.test')
    await dialog.getByLabel(/^Initial password/).fill('Practice-only-12345')
    await dialog.getByRole('checkbox', { name: /Use point of sale/ }).check()
    await dialog.getByRole('checkbox', { name: /Open a register/ }).check()
    await dialog.getByRole('button', { name: 'Create staff account', exact: true }).click()
    await expect(dialog).toHaveCount(0)
    await expect(practice.getByText('Taylor Trainer', { exact: true })).toBeVisible()
  }
  await go('Registers')
  await practice
    .getByRole('button', { name: /Close register/ })
    .first()
    .click()
  dialog = practice.getByRole('dialog', { name: 'Close register', exact: true })
  const amount = employee ? 12100 : 14100
  await dialog.getByLabel('$100 bills', { exact: true }).fill('1')
  await dialog.getByLabel('$20 bills', { exact: true }).fill(employee ? '1' : '2')
  await dialog.getByLabel('$1 bills', { exact: true }).fill('1')
  await dialog.getByRole('button', { name: 'Save ending count and close', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await practice
    .getByRole('dialog', { name: 'Register closeout report', exact: true })
    .getByRole('button', { name: 'Done', exact: true })
    .click()
  assert.ok(
    Object.values((await proof()).documents).some(
      (d) => d.ownerName === 'Trainee' && d.closingTotalCents === amount,
    ),
  )
  await practice.getByRole('button', { name: 'Show guide', exact: true }).click()
  await expect(practice.getByText('Training complete!', { exact: true })).toBeVisible()
  await practice.getByRole('button', { name: 'Return to live', exact: true }).click()
  await expect(main.getByRole('button', { name: 'Staff training', exact: true })).toHaveCount(0)
  assert.equal(
    await main.evaluate(() => localStorage.getItem('training-live-draft-sentinel')),
    'preserve-me',
  )
  await main.getByRole('link', { name: 'Settings', exact: true }).click()
  await expect(main.getByRole('button', { name: 'Start staff training', exact: true })).toHaveText(
    'Practice again',
  )
  await main.reload()
  await login(main)
  await expect(main.getByRole('button', { name: 'Staff training', exact: true })).toHaveCount(0)
  await main.getByRole('link', { name: 'Settings', exact: true }).click()
  await enter(true)
  assert.equal(
    Object.keys((await proof()).documents).filter((p) => p.startsWith('members/')).length,
    4,
  )
  await practice.getByRole('button', { name: 'Return to live', exact: true }).click()
  await expect(main.getByRole('button', { name: 'Staff training', exact: true })).toHaveCount(0)
  await main.getByRole('button', { name: 'Sign out', exact: true }).click()
  uid = 'different-training-staff'
  await login(main)
  await expect(main.getByRole('button', { name: 'Staff training', exact: true })).toBeVisible()
  assert.equal(remoteMutations, 0)
  assert.deepEqual(trainingRequests, [])
  assert.deepEqual(errors, [])
  console.log(
    `${track} training passed: actual live member/POS/catalog/staff/register screens, complete course outcomes, employee restrictions, native proof validation, isolated network/session, completion in Settings, reload persistence, fresh retake and per-user separation. No production writes or external effects.`,
  )
} catch (error) {
  if (practice && !practice.isClosed()) {
    console.log('Practice alerts:', await practice.getByRole('alert').allTextContents())
    await practice.screenshot({ path: join(tmpdir(), 'cerms-training-failure.png') })
    console.log('Practice excerpt:', (await practice.locator('body').innerText()).slice(-5500))
  }
  console.log('Page errors:', errors)
  throw error
} finally {
  await app?.close()
  await rm(directory, { recursive: true, force: true })
}
