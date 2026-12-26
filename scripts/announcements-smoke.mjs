// Disposable desktop; every network call and external-browser action is intercepted.
import { _electron as electron, expect } from 'playwright/test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, copyFile, writeFile, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { tmpdir } from 'node:os'
import { announcementOwner as uid } from '../functions/announcement-domain.mjs'

const dir = await mkdtemp(join(tmpdir(), 'cerms-announcements-'))
const email = 'announcements@example.test',
  base = 'projects/cerms-7af24/databases/cerms/documents'
await mkdir(join(dir, 'resources/branding'), { recursive: true })
await copyFile('resources/branding/icon.png', join(dir, 'resources/branding/icon.png'))
await writeFile(
  join(dir, 'package.json'),
  JSON.stringify({
    name: 'announcement-fixture',
    version: '5.0.0-alpha.11',
    main: 'bootstrap.cjs',
  }),
)
await writeFile(
  join(dir, 'bootstrap.cjs'),
  `
const {app,net,shell}=require('electron');
const original=app.setPath.bind(app);
app.setPath=(name,value)=>original(name,name==='userData'?${JSON.stringify(join(dir, 'profile'))}:value);
(async()=>{
  const {fixture,stored,id}=await import(${JSON.stringify(pathToFileURL(resolve('scripts/fixtures/announcements.mjs')).href)});
  const f=fixture();global.announcementFixture=f;global.announcementOpened=[];global.announcementCalls=[];
  for(let n=1;n<=50;n++)f.docs.set('desktopAnnouncements/global/messages/'+id(n),stored({beforeVersion:'5.0.0-alpha.10'}));
  f.docs.set('desktopAnnouncements/global/messages/'+id(51),stored({title:'Manual update required'}));
  f.docs.set('desktopAnnouncements/global/messages/'+id(52),stored({title:'General news',kind:'info',beforeVersion:null,links:[],dismissible:true}));
  f.docs.set('system/club-a/announcements/'+id(53),stored({title:'Private business news',kind:'info',beforeVersion:null,links:[]}));
  f.docs.set('system/club-b/announcements/'+id(54),stored({title:'Foreign confidential notice',kind:'info',beforeVersion:null,links:[]}));
  f.docs.set('users/${uid}',{uid:'${uid}',access:'club-a',displayName:'Sample Owner',email:${JSON.stringify(email)},version:'99.0.0'});
  global.announcementCall=async(data,auth)=>{
    global.announcementCalls.push(data);
    let actor;
    if(auth){try{actor=JSON.parse(Buffer.from(auth.replace(/^Bearer /,'' ).split('.')[1],'base64url')).sub}catch{}}
    try{return {result:await f.call(data,actor)}}catch(e){return {error:{status:e.code,message:e.message}}}
  };
  const local=net.fetch.bind(net);
  net.fetch=async(url,options)=>{
    if(String(url).startsWith('file:'))return local(url,options);
    if(String(url).endsWith('/desktopAnnouncements'))return new Response(JSON.stringify(await global.announcementCall(JSON.parse(options.body).data,options.headers.Authorization)));
    return new Response('{}',{status:503});
  };
  shell.openExternal=async(url)=>{global.announcementOpened.push(url)};
  global.fetch=async()=>new Response('[]');
  require(${JSON.stringify(resolve('out/main/index.js'))});
})().catch(e=>{console.error(e);app.exit(1)});
`,
)
const now = Math.floor(Date.now() / 1000),
  token =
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
const env = { ...process.env, ELECTRON_RENDERER_URL: '' }
delete env.ELECTRON_RUN_AS_NODE
const encode = (v) =>
  v === null
    ? { nullValue: null }
    : typeof v === 'string'
      ? { stringValue: v }
      : typeof v === 'boolean'
        ? { booleanValue: v }
        : typeof v === 'number'
          ? { integerValue: String(v) }
          : Array.isArray(v)
            ? { arrayValue: { values: v.map(encode) } }
            : {
                mapValue: {
                  fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, encode(x)])),
                },
              }
let app
async function launch() {
  app = await electron.launch({ args: [dir, '--mute-audio'], env, timeout: 20000 })
  await app.context().route('https://**/*', async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      body = request.postData() ? request.postDataJSON() : {}
    const reply = (value) =>
      route.fulfill({ contentType: 'application/json', body: JSON.stringify(value) })
    if (url.hostname === 'identitytoolkit.googleapis.com') {
      if (url.pathname.endsWith(':signInWithPassword'))
        return reply({
          localId: uid,
          email,
          idToken: token,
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
              displayName: 'Sample Owner',
              providerUserInfo: [{ providerId: 'password', email, federatedId: email }],
            },
          ],
        })
    }
    if (url.hostname === 'securetoken.googleapis.com')
      return reply({
        user_id: uid,
        id_token: token,
        access_token: token,
        token_type: 'Bearer',
        refresh_token: 'synthetic-refresh',
        expires_in: '3600',
      })
    if (url.pathname.endsWith('/desktopAnnouncements'))
      return reply(
        await app.evaluate(
          async (_, { body, auth }) => globalThis.announcementCall(body.data, auth),
          { body, auth: request.headers().authorization },
        ),
      )
    if (url.hostname === 'firestore.googleapis.com') {
      if (url.pathname.includes('/Listen/')) return route.abort()
      assert.ok(url.pathname.startsWith('/v1/' + base), 'Only named cerms allowed')
      const document = async (name) => {
        const d = await app.evaluate(
          (_, path) => globalThis.announcementFixture.docs.get(path),
          name.slice(base.length + 1),
        )
        return d
          ? {
              found: {
                name,
                fields: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, encode(v)])),
                createTime: '2026-11-18T12:00:00Z',
                updateTime: '2026-11-18T12:00:00Z',
              },
            }
          : { missing: name, readTime: '2026-11-18T12:00:00Z' }
      }
      if (url.pathname.endsWith(':batchGet'))
        return reply(await Promise.all(body.documents.map(document)))
      if (url.pathname.endsWith(':runQuery')) return reply([])
      if (request.method() === 'GET') {
        const d = await document(url.pathname.slice(4))
        return d.found
          ? reply(d.found)
          : route.fulfill({ status: 404, body: '{"error":{"status":"NOT_FOUND"}}' })
      }
      throw Error('Unexpected synthetic database mutation')
    }
    return route.abort()
  })
  const page = await app.firstWindow()
  page.setDefaultTimeout(15000)
  page.on('requestfailed', (request) => {
    if (request.url().endsWith('/desktopAnnouncements'))
      console.log(
        'Synthetic failed announcement request:',
        request.method(),
        request.postData(),
        request.failure(),
      )
  })
  return page
}
try {
  let page = await launch()
  const banners = page.getByRole('region', { name: 'CERMS announcements' })
  await expect(banners.getByRole('article', { name: 'Manual update required' })).toBeVisible()
  await expect(banners.getByRole('button', { name: 'Download Mac' })).toBeVisible()
  await expect(banners.getByRole('button', { name: 'Download Windows' })).toHaveCount(0)
  await expect(page.getByText('Private business news', { exact: true })).toHaveCount(0)
  assert.ok(
    await app.evaluate(() =>
      globalThis.announcementCalls.some((d) => d.action === 'list' && d.cursor),
    ),
    'Continue after an entirely ineligible source page',
  )
  await banners.getByRole('button', { name: 'Download Mac' }).click()
  await expect
    .poll(() => app.evaluate(() => globalThis.announcementOpened))
    .toEqual(['https://example.test/mac.dmg'])
  await page.evaluate(() => (location.hash = 'settings'))
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill('synthetic-password')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(banners.getByRole('article', { name: 'Private business news' })).toBeVisible()
  await expect(page.getByText('Foreign confidential notice', { exact: true })).toHaveCount(0)
  await banners.getByRole('button', { name: 'Dismiss General news' }).click()
  await expect(banners.getByRole('article', { name: 'General news' })).toHaveCount(0)
  await banners.getByRole('button', { name: /View announcements/ }).click()
  await expect(
    page.getByRole('dialog').getByRole('article', { name: 'General news' }),
  ).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click()
  await page.getByRole('button', { name: 'Create announcement', exact: true }).click()
  const editor = page.getByRole('dialog', { name: 'Create announcement' })
  await editor.getByLabel('Announcement title').fill('Synthetic new notice')
  await editor.getByLabel('Announcement message').fill('Training-day opening hours have changed.')
  await editor.getByRole('button', { name: 'Save draft', exact: true }).click()
  const row = page.locator('.announcement-admin tr').filter({ hasText: 'Synthetic new notice' })
  const findSaved = async () => {
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.locator('.announcement-admin')).not.toContainText('Loading announcements…')
    if (!(await row.count()))
      await page.getByRole('button', { name: 'Next announcement management page' }).click()
  }
  await findSaved()
  await expect(row).toContainText('Draft / paused')
  await expect(banners.getByRole('article', { name: 'Synthetic new notice' })).toHaveCount(0)
  await row.getByRole('button', { name: 'Edit announcement' }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Publish announcement', exact: true })
    .click()
  await findSaved()
  await expect(row).toContainText('Published')
  await expect(banners.getByRole('article', { name: 'Synthetic new notice' })).toBeVisible()
  await row.getByRole('button', { name: 'Pause announcement' }).click()
  await expect(
    page.getByText('Announcement paused. Clients refresh within a minute.', { exact: true }),
  ).toBeVisible()
  await findSaved()
  await expect(row).toContainText('Draft / paused')
  await expect(banners.getByRole('article', { name: 'Synthetic new notice' })).toHaveCount(0)
  // Edits reappear after a prior revision was dismissed.
  await app.evaluate(() => {
    const f = globalThis.announcementFixture
    for (const [path, d] of f.docs)
      if (d.title === 'General news') {
        d.revision++
        d.updatedAt++
      }
  })
  await page.evaluate(() => window.dispatchEvent(new Event('cerms:announcements-changed')))
  await expect(banners.getByRole('article', { name: 'General news' })).toBeVisible()
  await page.getByRole('button', { name: 'Create announcement', exact: true }).click()
  await editor.getByLabel('Announcement type').selectOption('update')
  await editor.getByLabel('Announcement target version').fill('5.0.0-alpha.12')
  await editor.getByLabel('Preview installed version').fill('5.0.0-alpha.11')
  await expect(
    editor.getByText('Visible for this version and platform once published.'),
  ).toBeVisible()
  await editor.getByLabel('Preview installed version').fill('5.0.0-alpha.12')
  await expect(editor.getByText('Hidden for this version, platform or schedule.')).toBeVisible()
  await editor.screenshot({ path: join(tmpdir(), 'cerms-announcement-editor.png') })
  await editor.getByRole('button', { name: 'Cancel', exact: true }).click()
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: join(tmpdir(), 'cerms-announcement-banners.png') })
  const mutations = await app.evaluate(() => globalThis.announcementFixture.writes)
  assert.ok(
    mutations.length >= 3 &&
      mutations.every((p) => p.startsWith('desktopAnnouncements/global/messages/')),
  )
  await page.getByRole('button', { name: 'About CERMS', exact: true }).click()
  await expect.poll(() => Promise.resolve(app.windows().length)).toBe(2)
  const about = app.windows().find((w) => w !== page)
  assert.match(
    await about.evaluate(() =>
      window.desktop.getAnnouncements().then(
        () => 'allowed',
        (e) => e.message,
      ),
    ),
    /not available|not allowed|unavailable|denied|main window|untrusted/i,
  )
  await about.close()
  await app.close()
  app = null
  await writeFile(
    join(dir, 'package.json'),
    JSON.stringify({
      name: 'announcement-fixture',
      version: '5.0.0-alpha.12',
      main: 'bootstrap.cjs',
    }),
  )
  page = await launch()
  await page.getByRole('button', { name: /View announcements/ }).click()
  await expect(page.getByRole('article', { name: 'General news' })).toBeVisible()
  await expect(page.getByRole('article', { name: 'Manual update required' })).toHaveCount(0)
  assert.ok(
    (
      await app.evaluate(() => globalThis.announcementCalls.filter((d) => d.action === 'list'))
    ).every((d) => d.version === '5.0.0-alpha.12'),
  )
  console.log(
    'Announcement flow passed: login/private visibility, cursor continuation, native Mac link, draft/publish/pause, dismiss/revision, version preview, trusted-window IPC and update disappearance after version change. All data and browser effects synthetic.',
  )
} catch (error) {
  if (app) {
    const page = app.windows()[0]
    console.log(
      'Synthetic announcement error notices:',
      await page.getByRole('alert').allTextContents(),
    )
    console.log(
      'Synthetic announcement last requests:',
      await app.evaluate(() => globalThis.announcementCalls.slice(-4)),
    )
    console.log('Synthetic dialog text:', await page.getByRole('dialog').allTextContents())
  }
  throw error
} finally {
  await app?.close()
  await rm(dir, { recursive: true, force: true })
}
