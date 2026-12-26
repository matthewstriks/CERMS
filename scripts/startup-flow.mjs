// Run via node scripts/pagination-smoke.mjs --startup-only with its disposable, intercepted profile.
import { expect } from 'playwright/test'
import assert from 'node:assert/strict'

async function verifyWorkspaceStatus(app, page) {
  await app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('app:service-status')
    globalThis.workspaceTone = 'green'
    ipcMain.handle('app:service-status', () => ({
      checkedAt: Date.now(),
      rows: ['Internet', 'Auth', 'Database', 'API', 'Storage'].map((name) => ({
        id: name.toLowerCase(),
        name,
        tone: name === 'Database' ? globalThis.workspaceTone : 'green',
        detail: 'Synthetic check',
      })),
    }))
  })
  const trigger = page.getByRole('button', { name: /^Service status:/ })
  const dot = page.locator('.theme-toggle + .workspace-services button .service-dot')
  const panel = page.getByRole('dialog', { name: 'Service status', exact: true })
  await expect(trigger).toHaveText('')
  await expect(dot).toBeVisible()
  const theme = await page.locator('.theme-toggle').boundingBox()
  const bounds = await dot.boundingBox()
  assert.ok(bounds.x >= theme.x + theme.width)
  assert.ok(Math.abs(bounds.y + bounds.height / 2 - theme.y - theme.height / 2) < 2)
  const colors = new Set()
  for (const tone of ['green', 'yellow', 'red']) {
    await app.evaluate((_, color) => { globalThis.workspaceTone = color }, tone)
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await expect(dot).toHaveClass(new RegExp('service-' + tone))
    colors.add(await dot.evaluate((node) => getComputedStyle(node).backgroundColor))
    if (tone === 'green')
      await page.locator('.topbar-right').screenshot({ path: 'artifacts/workspace-status.png' })
    await trigger.click()
    await expect(panel.getByRole('listitem')).toHaveCount(5)
    await expect(panel.locator('li').filter({ hasText: 'Database' }).locator('.service-dot'))
      .toHaveClass(new RegExp('service-' + tone))
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
  }
  assert.equal(colors.size, 3)
}

export async function startupFlow({
  app,
  page,
  credentials,
  recentMembers,
  queries,
  docs,
  uid,
  email,
  club,
}) {
  const splash = page.locator('.startup')
  const count = (kind) =>
    queries.filter((q) => q.from[0].collectionId === kind && !q.startAt).length
  const go = async (tab) => page.locator(`nav a[href="#${tab}"]`).click()
  await expect(splash).toContainText('Signing in')
  await expect(splash.locator('.startup-logo')).toHaveJSProperty('complete', true)
  assert.equal(queries.length, 0)
  assert.ok(await splash.evaluate((node) => node.getAnimations({ subtree: true }).length > 0))
  await page.screenshot({ path: 'artifacts/startup-login.png' })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect
    .poll(() => splash.evaluate((node) => node.getAnimations({ subtree: true }).length))
    .toBe(0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  credentials.resolve()
  await expect(splash).toContainText('Preparing your workspace')
  await expect.poll(() => count('members')).toBe(1)
  await expect(page.locator('.app-layout')).toHaveAttribute('inert', '')
  await page.screenshot({ path: 'artifacts/startup-workspace.png' })
  await expect(splash).toHaveCount(0, { timeout: 4000 })
  // A stalled optional page must not hold the workspace closed.
  await expect(page.getByText('Live updates', { exact: true })).toBeVisible()
  recentMembers.resolve()
  await expect
    .poll(() => queries.filter((q) => q.from[0].collectionId === 'members').length > 1)
    .toBe(true)
  assert.equal(count('products'), 1)
  assert.equal(count('categories'), 1)
  assert.ok(
    queries.every((q) => ['products', 'categories', 'members'].includes(q.from[0].collectionId)),
  )
  await go('products')
  await expect(page.locator('main table tbody tr')).toHaveCount(50)
  assert.equal(count('products'), 1)
  assert.equal(count('categories'), 1)
  await go('sales')
  await expect(page.locator('.pos-favorites .pos-product')).toHaveCount(50)
  assert.equal(count('products'), 1)
  assert.equal(count('categories'), 1)
  await go('members')
  const rows = page.locator('main table tbody tr:has(.member-row-actions)')
  await expect(rows).toHaveCount(50)
  const first = count('members')
  await go('overview')
  await expect(page.getByText('Live updates', { exact: true })).toBeVisible()
  await go('members')
  await expect(rows).toHaveCount(50)
  assert.equal(count('members'), first)
  await page.getByRole('button', { name: 'Refresh', exact: true }).click()
  await expect.poll(() => count('members')).toBe(first + 1)
  await expect(rows).toHaveCount(50)
  await go('overview')
  await expect(rows).not.toHaveCount(50)
  docs.get('users/' + uid).access = 'other'
  await go('members')
  await expect(page.getByText(/Your club access has changed/)).toBeVisible()
  await expect(rows).toHaveCount(0)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.locator('#login-email')).toBeVisible()
  // Normal sign-in without the stall must serve the preloaded page on first open.
  docs.get('users/' + uid).access = club
  docs.get('members/m000').name = 'Fresh Session'
  const before = count('members')
  await page.evaluate(() => {
    location.hash = 'overview'
  })
  await page.locator('#login-email').fill(email)
  await page.locator('#login-password').fill('synthetic-password')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByText('Live updates', { exact: true })).toBeVisible()
  await expect(splash).toHaveCount(0)
  assert.equal(count('members'), before + 1)
  await go('members')
  await expect(page.getByRole('button', { name: 'View Fresh Session' })).toBeVisible()
  assert.equal(count('members'), before + 1)
  await verifyWorkspaceStatus(app, page)
  console.log(
    'Startup, reduced motion, page reuse, refresh, access and toolbar status checks passed.',
  )
}
