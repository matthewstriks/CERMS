// Process history and support delivery in an isolated profile; all remote effects intercepted.
import { _electron as electron, expect } from 'playwright/test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, copyFile, writeFile, readFile, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const dir = await mkdtemp(join(tmpdir(), 'cerms-diagnostics-'))
await mkdir(join(dir, 'profile'))
await mkdir(join(dir, 'resources/branding'), { recursive: true })
await copyFile('resources/branding/icon.png', join(dir, 'resources/branding/icon.png'))
const pkg = JSON.parse(await readFile('package.json', 'utf8'))
await writeFile(
  join(dir, 'package.json'),
  JSON.stringify({ name: 'diagnostics-fixture', version: pkg.version, main: 'bootstrap.cjs' }),
)
await writeFile(
  join(dir, 'bootstrap.cjs'),
  `
const {app,net}=require('electron');
const original=app.setPath.bind(app);
app.setPath=(name,value)=>original(name,name==='userData'?${JSON.stringify(join(dir, 'profile'))}:value);
globalThis.diagnosticReports=[];
const originalFetch=net.fetch.bind(net);
net.fetch=async(url,options)=>{
  if(String(url).startsWith('file:'))return originalFetch(url,options);
  if(['https://us-central1-cerms-7af24.cloudfunctions.net/submitBugReport','https://us-central1-cerms-7af24.cloudfunctions.net/submitLoginSupport'].includes(String(url))){
    const data=JSON.parse(options.body).data;globalThis.diagnosticReports.push(data);
    return new Response(JSON.stringify({result:{reportId:data.requestId}}));
  }
  return new Response('{}',{status:503});
};
global.fetch=async()=>new Response('[]');
require(${JSON.stringify(resolve('out/main/index.js'))});
`,
)
const env = { ...process.env, ELECTRON_RENDERER_URL: '' }
delete env.ELECTRON_RUN_AS_NODE
const uid = 'c7D7AH07kgXmjn8tSiOgzHscLZ12',
  club = 'dev'
const base = 'projects/cerms-7af24/databases/cerms/documents'
const time = '2026-11-18T12:00:00.000Z'
const str = (value) => ({ stringValue: value })
const documents = new Map([
  [
    base + '/users/' + uid,
    {
      name: base + '/users/' + uid,
      fields: {
        uid: str(uid),
        displayName: str('Private Staff Name'),
        email: str('private@example.test'),
        access: str(club),
      },
      createTime: time,
      updateTime: time,
    },
  ],
  [
    base + '/system/' + club,
    {
      name: base + '/system/' + club,
      fields: { businessName: str('Synthetic Club') },
      createTime: time,
      updateTime: time,
    },
  ],
])
const token = () => {
  const now = Math.floor(Date.now() / 1000)
  return (
    'eyJhbGciOiJSUzI1NiJ9.' +
    Buffer.from(
      JSON.stringify({
        sub: uid,
        user_id: uid,
        email: 'private@example.test',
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
let app
let denyLogin = true,
  denyRegisters = false
async function launch() {
  app = await electron.launch({ args: [dir, '--mute-audio'], env, timeout: 20000 })
  await app.context().route('cerms://app/assets/firebase-messaging-*.js', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: 'export function createMessaging(){return{subscribeUnreadCount(receive){receive(0);return()=>{}}}}',
    }),
  )
  await app.context().route('https://**/*', async (route) => {
    const request = route.request(),
      url = new URL(request.url())
    const respond = (body, status = 200) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.hostname === 'identitytoolkit.googleapis.com') {
      if (url.pathname.endsWith(':signInWithPassword')) {
        if (denyLogin)
          return respond({ error: { code: 400, message: 'INVALID_LOGIN_CREDENTIALS' } }, 400)
        return respond({
          localId: uid,
          email: 'private@example.test',
          idToken: token(),
          refreshToken: 'private-refresh-token',
          expiresIn: '3600',
        })
      }
      if (url.pathname.endsWith(':lookup'))
        return respond({
          users: [
            {
              localId: uid,
              email: 'private@example.test',
              emailVerified: true,
              displayName: 'Private Staff Name',
              providerUserInfo: [
                {
                  providerId: 'password',
                  email: 'private@example.test',
                  federatedId: 'private@example.test',
                },
              ],
            },
          ],
        })
    }
    if (url.hostname === 'firestore.googleapis.com') {
      if (url.pathname.includes('/Listen/')) return route.abort()
      assert.ok(url.pathname.startsWith('/v1/' + base), 'Only named cerms requests are allowed')
      if (url.pathname.endsWith(':batchGet'))
        return respond(
          request
            .postDataJSON()
            .documents.map((name) =>
              documents.has(name)
                ? { found: documents.get(name) }
                : { missing: name, readTime: time },
            ),
        )
      if (url.pathname.endsWith(':runQuery')) {
        if (
          denyRegisters &&
          request.postDataJSON().structuredQuery?.from?.[0]?.collectionId === 'registers'
        )
          return respond(
            {
              error: {
                code: 403,
                status: 'PERMISSION_DENIED',
                message: 'Synthetic register failure',
              },
            },
            403,
          )
        return respond([])
      }
      throw Error('Unexpected document mutation in diagnostics check')
    }
    if (url.pathname.endsWith('/accountSettings'))
      return respond({
        result: {
          displayName: 'Private Staff Name',
          profileEmail: 'private@example.test',
          email: 'private@example.test',
          emailVerified: true,
          version: '1',
        },
      })
    if (url.pathname.endsWith('/inventoryEmailSettings'))
      return respond({ result: { enabled: false, recipients: [], revision: 0 } })
    return route.abort()
  })
  const main = await app.firstWindow()
  main.setDefaultTimeout(15000)
  return main
}
try {
  let main = await launch()
  await main.getByLabel('Email', { exact: true }).fill('private@example.test')
  await main.getByLabel('Password', { exact: true }).fill('private-password')
  await main.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(main.getByRole('alert')).toContainText('Unable to sign in')
  denyLogin = false
  await main.getByLabel('Password', { exact: true }).fill('private-password')
  await main.evaluate(() => {
    location.hash = 'members'
  })
  await main.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(main.getByRole('button', { name: 'Report a bug', exact: true })).toBeVisible()
  await main.evaluate(() => {
    location.hash = 'registers'
  })
  await expect(main.getByRole('button', { name: 'Closed registers', exact: true })).toBeVisible()
  await expect
    .poll(() => main.evaluate(() => window.__cermsDiagnostics().join('\n')))
    .toContain('registers.list completed')
  denyRegisters = true
  await main.getByRole('button', { name: 'Closed registers', exact: true }).click()
  await expect(main.getByRole('alert')).toContainText('not permitted')
  await main.evaluate(() => {
    location.hash = 'settings'
  })
  await expect(main.getByRole('heading', { name: 'Your account', exact: true })).toBeVisible()
  await main.evaluate(() => {
    console.error(new Error('private customer details password=private-password'))
    const cyclic = {}
    cyclic.self = cyclic
    console.warn(cyclic)
  })
  let opening = app.waitForEvent('window')
  await main.getByRole('button', { name: 'Report a bug', exact: true }).click()
  const support = await opening
  const context = await support.evaluate(() => window.desktop.getBugReportContext())
  const logs = context.logs.join('\n')
  for (const expected of [
    'auth.credentials failed',
    'auth.credentials completed',
    'auth.loadProfile completed',
    'session.ready info',
    'navigation.registers',
    'registers.list completed',
    'registers.list failed',
    'permission-denied',
    'navigation.settings',
    'renderer.consoleError failed',
    'renderer.consoleWarning info',
  ])
    assert.ok(logs.includes(expected), expected)
  for (const secret of [
    'private@example.test',
    'Private Staff Name',
    'private-password',
    'private-refresh-token',
    'private customer details',
    'Bearer ',
    'eyJhbGci',
  ])
    assert.ok(!logs.includes(secret), secret)
  assert.ok(context.logs.length <= 100 && context.logs.every((line) => line.length <= 2000))
  // Other windows cannot inject process events into workspace history.
  await support.evaluate(() =>
    window.desktop.recordDiagnostic({
      at: new Date().toISOString(),
      run: 'forged',
      operation: 'forged',
      process: 'forged.process',
      phase: 'info',
    }),
  )
  const denied = await main.evaluate(async () => {
    try {
      await window.desktop.getBugReportContext()
      return false
    } catch {
      return true
    }
  })
  assert.equal(denied, true)
  assert.ok(
    !(await support.evaluate(() => window.desktop.getBugReportContext())).logs
      .join('\n')
      .includes('forged.process'),
  )
  await support.getByLabel('Subject', { exact: true }).fill('Synthetic process log check')
  await support
    .getByLabel('What happened?', { exact: true })
    .fill('Synthetic failure; no live effects.')
  await support.getByRole('button', { name: 'Send bug report', exact: true }).click()
  await expect(support.getByRole('heading', { name: 'Report sent', exact: true })).toBeVisible()
  const delivered = await app.evaluate(() => globalThis.diagnosticReports)
  assert.equal(delivered.length, 1)
  assert.ok(delivered[0].context.logs.join('\n').includes('registers.list failed'))
  await app.close()
  app = undefined
  const persisted = await readFile(join(dir, 'profile/process-diagnostics.json'), 'utf8')
  assert.ok(persisted.includes('registers.list'))
  assert.ok(!persisted.includes('private-password'))
  main = await launch()
  opening = app.waitForEvent('window')
  await main.getByRole('button', { name: 'Support', exact: true }).click()
  const reopened = await opening
  const recovered = await reopened.evaluate(() => window.desktop.getBugReportContext())
  assert.equal(recovered.mode, 'login')
  assert.ok(recovered.logs.join('\n').includes('registers.list failed'))
  console.log(
    'Process diagnostics passed: failed/successful login, completed/failed registers, settings navigation, safe console capture, private support delivery, restricted IPC and restart recovery. All network effects intercepted.',
  )
} finally {
  await app?.close().catch(() => {})
  await rm(dir, { recursive: true, force: true })
}
