// A disposable desktop, isolated from the developer profile. All network, output and dialogs stubbed.
import { mkdtemp, mkdir, copyFile, writeFile, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { expect } from 'playwright/test'
import assert from 'node:assert/strict'
export async function recoveryFixture() {
  const dir = await mkdtemp(join(tmpdir(), 'cerms-recovery-'))
  await mkdir(join(dir, 'resources/branding'), { recursive: true })
  await copyFile('resources/branding/icon.png', join(dir, 'resources/branding/icon.png'))
  await writeFile(
    join(dir, 'package.json'),
    JSON.stringify({ name: 'recovery-fixture', version: '0.0.0', main: 'bootstrap.cjs' }),
  )
  await writeFile(
    join(dir, 'bootstrap.cjs'),
    `
  const {app,session,net,dialog}=require('electron')
  app.commandLine.appendSwitch('host-resolver-rules','MAP * ~NOTFOUND')
  const original=app.setPath.bind(app)
  app.setPath=(k,v)=>original(k,k==='userData'?${JSON.stringify(join(dir, 'profile'))}:v)
  const local=net.fetch.bind(net)
  net.fetch=async(url,options)=>String(url).startsWith('file:')?local(url,options):new Response('{}',{status:503})
  global.fetch=async()=>new Response('[]')
  global.reports=[]
  global.prompts=[]
  dialog.showMessageBox=async(...args)=>{
    const box=args.at(-1)
    global.prompts.push(box.buttons)
    return {response:Math.max(0,box.buttons.indexOf('Reopen workspace'))}
  }
  app.whenReady().then(()=>{
   session.fromPartition('incident-reporting').fetch=async(url,options)=>{
    if(!url.endsWith('/desktopIncident')) throw Error('unexpected endpoint')
    global.reports.push(JSON.parse(options.body).data)
    return new Response(JSON.stringify({result:{status:'sent'}}))
   }
  })
  require(${JSON.stringify(resolve('out/main/index.js'))})
 `,
  )
  return { dir, clear: () => rm(dir, { recursive: true, force: true }) }
}
export async function recoveryFlow(app, page, calls, commits) {
  const reopen = async (freeze) => {
    // Avoid destroying a renderer while Playwright still owns intercepted network requests.
    await page.waitForLoadState('networkidle')
    const opened = app.waitForEvent('window', { timeout: 30000 })
    await app.evaluate(({ BrowserWindow }, freeze) => {
      const w = BrowserWindow.getAllWindows()[0]
      if (freeze) w.emit('unresponsive')
      else w.webContents.forcefullyCrashRenderer()
    }, freeze)
    const next = await opened
    await expect(next.getByText(/reopened after an interruption/)).toBeVisible()
    await next.getByLabel('Email', { exact: true }).fill('matthew@example.test')
    await next.getByLabel('Password', { exact: true }).fill('synthetic-password')
    await next.getByRole('button', { name: 'Sign in', exact: true }).click()
    return next
  }
  await page.getByLabel('Search or scan products').fill('12345')
  await page.getByLabel('Search or scan products').press('Enter')
  await page.getByLabel('Quantity for Test retail').fill('2')
  await expect(page.getByText(/21\.60/).first()).toBeVisible()
  page = await reopen(true)
  await expect(page.getByLabel('Quantity for Test retail')).toHaveValue('2')
  await expect(page.getByText(/Saved cart restored/)).toBeVisible()
  await page.getByRole('button', { name: 'Take payment', exact: true }).click()
  const payment = page.getByRole('dialog', { name: 'Take payment', exact: true })
  await payment.getByLabel('Payment amount 1').fill('21.60')
  await payment.getByRole('button', { name: 'Complete sale', exact: true }).click()
  // The pending action renders disabled before the intercepted request has settled.
  await expect(payment.getByRole('button', { name: 'Retry same sale' })).toBeEnabled()
  await expect.poll(commits).toBe(1)
  await payment.getByRole('alert').last().waitFor()
  assert.equal(calls(), 1)
  assert.equal(commits(), 1)
  page = await reopen(false)
  await expect(page.getByRole('dialog', { name: 'Sale receipt', exact: true })).toBeVisible({
    timeout: 15000,
  })
  assert.equal(calls(), 1)
  assert.equal(commits(), 1)
  await page.waitForLoadState('networkidle')
  const auxiliary = app.waitForEvent('window')
  await page.evaluate(() => window.desktop.openAbout())
  await (await auxiliary).waitForLoadState('networkidle')
  await app.evaluate(({ BrowserWindow }) => {
    const about = BrowserWindow.getAllWindows().find((w) =>
      w.webContents.getURL().includes('about.html'),
    )
    about.webContents.forcefullyCrashRenderer()
  })
  await expect.poll(() => app.evaluate(() => globalThis.reports.length)).toBe(3)
  await expect.poll(() => app.windows().length).toBe(1)
  await expect(page.getByRole('dialog', { name: 'Sale receipt', exact: true })).toBeVisible()
  const { reports, prompts } = await app.evaluate(() => ({
    reports: globalThis.reports,
    prompts: globalThis.prompts,
  }))
  assert.equal(prompts.length, 3)
  assert.deepEqual(prompts[0], ['Keep waiting', 'Reopen workspace'])
  assert.deepEqual(prompts[1], ['Reopen workspace', 'Quit CERMS'])
  assert.deepEqual(prompts[2], ['Close affected window'])
  assert.equal(reports[2].window, 'about')
  assert.equal(reports.length, 3)
  assert.equal(reports[0].reason, 'unresponsive')
  assert.ok(reports[0].seconds >= 15)
  assert.ok(['killed', 'crashed', 'abnormal-exit'].includes(reports[1].reason))
  assert.ok(
    !/requestId|email|cashier|amount|payment|customer|password/i.test(JSON.stringify(reports)),
  )
  await app.context().unrouteAll({behavior:'wait'})
  console.log(
    'Recovered cart and committed receipt, then isolated an About window crash. One sale call, one commit, three intercepted incident emails.',
  )
}
