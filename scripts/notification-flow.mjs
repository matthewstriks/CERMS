// node scripts/pagination-smoke.mjs --notifications-only
import assert from 'node:assert/strict'
import { expect } from 'playwright/test'
export async function notificationFlow({ app, page, uid, email, secondEmail }) {
  const banners = () =>
    app.evaluate(() =>
      globalThis.banners.map(({ title, body, silent }) => ({ title, body, silent })),
    )
  const settings = page.getByRole('region', { name: 'Desktop notifications' })
  const button = (name) => settings.getByRole('button', { name })
  const toggle = (name) => settings.getByRole('switch', { name })
  const go = (name) => page.locator('nav a[href="#' + name + '"]').click()
  await go('settings')
  await expect(button('Test notification')).toBeEnabled()
  await expect(settings.getByRole('switch', { checked: false })).toHaveCount(3)
  await button('Test notification').click()
  await expect.poll(banners).toHaveLength(1)
  await toggle('Unread messages').click()
  await toggle('Expiring rentals').click()
  await settings.getByRole('combobox').selectOption('10')
  await toggle('Completed downloads').click()
  await button('Save notifications').click()
  await expect(settings.getByText('Desktop notifications saved.')).toBeVisible()
  await settings.screenshot({ path: 'artifacts/desktop-notifications.png' })
  await page.waitForFunction(() => window.__admissionsFixture?.active)
  await page.evaluate(() => {
    const row = window.__admissionsFixture.state.rows[0]
    const state = { status: 'live', rows: [{ ...row, expiresAt: Date.now() + 9 * 60000 }] }
    for (let i = 0; i < 2; i++)
      window.dispatchEvent(new CustomEvent('admissions-fixture', { detail: state }))
  })
  await expect.poll(banners).toHaveLength(2)
  await page.evaluate(() => {
    const lastMessage = { senderUid: 'sender', sequence: 1, text: 'private synthetic message' }
    window.__messagingFixture = {
      chats: [{ id: 'a', lastMessage, lastSequence: 1, readBy: {} }],
      messages: { a: [lastMessage] },
    }
    window.dispatchEvent(new Event('messaging-fixture'))
  })
  await expect.poll(banners).toHaveLength(3)
  await app.evaluate(({ session, BrowserWindow }) => {
    for (const status of ['cancelled', 'interrupted', 'completed']) {
      const item = {
        getFilename: () => 'private-report.csv',
        getURL: () => 'blob:cerms://app/fixture',
        once: (_, done) => done({}, status),
      }
      session.defaultSession.emit(
        'will-download',
        {},
        item,
        BrowserWindow.getAllWindows()[0].webContents,
      )
    }
  })
  const notices = await banners()
  assert.deepEqual(
    notices.map((n) => n.title),
    ['CERMS 5', 'Rentals ending soon', 'Unread messages', 'Download complete'],
  )
  assert.ok(notices.every((n) => n.silent))
  assert.doesNotMatch(JSON.stringify(notices), /private|Fixture Guest|sender|Locker|@/)
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].minimize())
  await expect
    .poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isMinimized()))
    .toBe(true)
  await app.evaluate(() => {
    globalThis.banners.at(-1).emit('click')
  })
  await expect
    .poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isMinimized()))
    .toBe(false)
  await expect(settings).toBeVisible()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.locator('#login-email')).toBeVisible()
  assert.equal(await page.evaluate(() => window.desktop.testNotification()), false)
  const saved = await page.evaluate(
    (uid) => JSON.parse(localStorage.getItem('cerms.desktop-notifications.' + uid)),
    uid,
  )
  assert.deepEqual(saved, { messages: true, rentals: true, downloads: true, minutes: 10 })
  await page.locator('#login-email').fill(secondEmail)
  await page.locator('#login-password').fill('synthetic-password')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await go('settings')
  await expect(button('Test notification')).toBeEnabled()
  await expect(settings.getByRole('switch', { checked: false })).toHaveCount(3)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.locator('#login-email').fill(email)
  await page.locator('#login-password').fill('synthetic-password')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await go('settings')
  await expect(settings.getByRole('switch', { checked: true })).toHaveCount(3)
  await expect(settings.getByRole('combobox')).toHaveValue('10')
  await toggle('Expiring rentals').click()
  await button('Save notifications').click()
  await page.waitForFunction(() => !window.__admissionsFixture.active)
  console.log(
    'Desktop notifications passed: settings, account persistence, privacy, reminders, unread messages, completed CSV only, focus and sign-out. Native delivery intercepted.',
  )
}
