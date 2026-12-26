// Run after building. Both processes use the same disposable profile, with network calls blocked.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import electronPath from 'electron'
import { _electron as electron, expect } from 'playwright/test'

const directory = await mkdtemp(join(tmpdir(), 'cerms-instance-'))
const profile = join(directory, 'profile')
const env = { ...process.env, ELECTRON_RENDERER_URL: '' }
delete env.ELECTRON_RUN_AS_NODE
const args = [directory, '--mute-audio']
const launch = () => electron.launch({ args, env, timeout: 20000 })
let desktop
let launches = 0
async function duplicate() {
  await promisify(execFile)(electronPath, [...args, '--duplicate-test'], { env, timeout: 15000 })
  launches++
  await expect.poll(() => desktop.evaluate(() => globalThis.duplicateCount)).toBe(launches)
}
const visible = () =>
  desktop.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()
      .filter((w) => w.isVisible() && !w.isMinimized())
      .map((w) => new URL(w.webContents.getURL()).pathname),
  )

try {
  await mkdir(join(directory, 'resources/branding'), { recursive: true })
  await copyFile('resources/branding/icon.png', join(directory, 'resources/branding/icon.png'))
  await writeFile(
    join(directory, 'package.json'),
    JSON.stringify({ name: 'cerms-instance-test', version: '0.0.0', main: 'bootstrap.cjs' }),
  )
  await writeFile(
    join(directory, 'bootstrap.cjs'),
    `
    const { app, net } = require('electron')
    const setPath = app.setPath.bind(app)
    app.setPath = (key, value) => setPath(key, key === 'userData' ? ${JSON.stringify(profile)} : value)
    globalThis.duplicateCount = 0
    app.on('second-instance', () => globalThis.duplicateCount++)
    if (process.argv.includes('--duplicate-test'))
      app.on('browser-window-created', () => app.exit(10))
    const local = net.fetch.bind(net)
    net.fetch = async (url, options) => String(url).startsWith('file:')
      ? local(url, options) : new Response('{}', { status: 503 })
    global.fetch = async () => new Response('{}', { status: 503 })
    require(${JSON.stringify(resolve('out/main/index.js'))})
    `,
  )
  desktop = await launch()
  const main = await desktop.firstWindow()
  await main.locator('#login-email').fill('unfinished@example.test')
  assert.equal(await desktop.evaluate(({ app }) => app.hasSingleInstanceLock()), true)
  await desktop.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].minimize())
  await expect.poll(visible).toEqual([])
  await duplicate()
  await expect.poll(visible).toEqual(['/index.html'])
  await expect(main.locator('#login-email')).toHaveValue('unfinished@example.test')

  const assistantOpening = desktop.waitForEvent('window')
  await main.evaluate(() => window.desktop.openAssistant())
  const assistant = await assistantOpening
  await expect.poll(visible).toContain('/assistant.html')
  await duplicate()
  await expect
    .poll(() =>
      desktop.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getFocusedWindow()?.webContents.getURL(),
      ),
    )
    .toBe('cerms://app/index.html')
  assert.deepEqual((await visible()).sort(), ['/assistant.html', '/index.html'])
  await assistant.close()

  const opened = desktop.waitForEvent('window')
  await main.evaluate(() => {
    void window.desktop.openTraining({ track: 'employee' })
  })
  const practice = await opened
  await expect.poll(visible).toEqual(['/training.html'])
  await desktop.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()
      .find((w) => w.webContents.getURL().includes('training.html'))
      .minimize()
  })
  await expect.poll(visible).toEqual([])
  await duplicate()
  await expect.poll(visible).toEqual(['/training.html'])
  await practice.close()
  await expect.poll(visible).toEqual(['/index.html'])
  await expect(main.locator('#login-email')).toHaveValue('unfinished@example.test')

  if (process.platform === 'darwin') {
    await main.close()
    await expect.poll(visible).toEqual([])
    await duplicate()
    await expect.poll(visible).toEqual(['/index.html'])
    await desktop.evaluate(({ app }) => {
      app.emit('activate')
    })
    assert.equal(
      await desktop.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length),
      1,
    )
  }

  await desktop.close()
  desktop = await launch()
  await expect((await desktop.firstWindow()).locator('#login-email')).toBeVisible()
  assert.equal(await desktop.evaluate(({ app }) => app.hasSingleInstanceLock()), true)
  console.log(
    'Duplicate launches restored the current window, protected Training and allowed a clean restart.',
  )
} finally {
  await desktop?.close()
  await rm(directory, { recursive: true, force: true })
}
