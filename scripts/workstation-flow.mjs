// node scripts/pagination-smoke.mjs --workstation-only. Emit local events without sleeping or locking the OS.
import assert from 'node:assert/strict'
import { expect } from 'playwright/test'
export async function workstationFlow({
  app,
  page,
  docs,
  club,
  queries,
  controls,
  email,
  secondEmail,
}) {
  const signal = (...events) =>
    app.evaluate(({ powerMonitor }, events) => {
      for (const event of events) powerMonitor.emit(event)
    }, events)
  const canSell = () =>
    app.evaluate(({ Menu }) => Menu.getApplicationMenu().getMenuItemById('new-order').enabled)
  const gate = page.locator('.workstation-cover')
  const password = gate.getByLabel('Enter your CERMS password')
  const button = (name) => gate.getByRole('button', { name })
  const signin = async (pass = 'synthetic-password') => {
    await password.fill(pass)
    await button('Unlock and refresh').click()
  }
  const activeReads = () => queries.filter((q) => q.from[0].collectionId === 'activity').length
  await expect(page.getByText('Live updates', { exact: true })).toBeVisible()
  await expect.poll(canSell).toBe(true)
  const previous = controls.permissionReads
  controls.delayActivity = true
  docs.get('system/' + club + '/staffPermissions/second').permissions.processSales = false
  await signal('suspend', 'lock-screen', 'resume')
  await expect(gate).toContainText('Workspace paused')
  assert.equal(await canSell(), false)
  assert.equal(activeReads(), 0)
  await signal('unlock-screen')
  await expect(gate).toContainText('Refreshing workspace')
  await expect(page.locator('.workstation-content')).toHaveAttribute('inert', '')
  await expect.poll(activeReads).toBe(1)
  assert.equal(
    await page.evaluate(() =>
      window.desktop.openAssistant().then(
        () => false,
        () => true,
      ),
    ),
    true,
  )
  controls.delayActivity = false
  await expect(gate).toHaveCount(0, { timeout: 15000 })
  assert.ok(controls.permissionReads > previous)
  assert.equal(activeReads(), 2)
  assert.equal(await canSell(), false)
  await expect(page.getByText('Live updates', { exact: true })).toBeVisible()
  await page.locator('nav a[href="#settings"]').click()
  const settings = page.getByRole('region', { name: 'Workstation lock' })
  await settings.getByLabel('Require password after sleep or screen lock').check()
  await settings.getByRole('combobox').selectOption('5')
  await settings.getByRole('button', { name: 'Save lock settings' }).click()
  await expect(settings.getByText('Workstation settings saved.')).toBeVisible()
  await signal('lock-screen', 'unlock-screen')
  await expect(password).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(gate).toBeVisible()
  await page.screenshot({ path: 'artifacts/workstation-locked.png' })
  const before = activeReads()
  await signin('incorrect')
  await expect(gate.getByRole('alert')).toContainText('Password not accepted')
  assert.equal(activeReads(), before)
  controls.denyRefresh = true
  await signin()
  await expect(gate.getByRole('alert')).toContainText('Could not verify')
  controls.denyRefresh = false
  await signin()
  await expect(gate).toHaveCount(0, { timeout: 15000 })
  await expect(settings).toBeVisible()
  await app.evaluate(({ powerMonitor }) => {
    powerMonitor.getSystemIdleTime = () => 301
  })
  await expect(password).toBeVisible({ timeout: 8000 })
  await app.evaluate(({ powerMonitor }) => {
    powerMonitor.getSystemIdleTime = () => 0
  })
  await signin()
  await expect(gate).toHaveCount(0, { timeout: 15000 })
  await settings.getByRole('button', { name: 'Lock now' }).click()
  await expect(password).toBeVisible()
  docs.get('users/second').access = 'other'
  await signin()
  await expect(gate.getByRole('alert')).toContainText('Could not verify')
  await button('Sign out').click()
  await expect(page.locator('#login-email')).toBeVisible()
  await signal('suspend', 'resume')
  await expect(gate).toHaveCount(0)
  docs.get('users/second').access = club
  const login = async (address) => {
    await page.locator('#login-email').fill(address)
    await page.getByLabel('Password', { exact: true }).fill('synthetic-password')
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(page.locator('nav a[href="#settings"]')).toBeVisible({ timeout: 15000 })
  }
  await login(secondEmail)
  await signal('suspend', 'resume')
  await expect(password).toBeVisible()
  await button('Sign out').click()
  await login(email)
  const reads = activeReads()
  await signal('suspend', 'resume')
  await expect.poll(activeReads).toBeGreaterThan(reads)
  await expect(gate).toHaveCount(0, { timeout: 15000 })
  await expect.poll(canSell).toBe(true)
  console.log(
    'Workstation recovery passed in isolated Electron with simulated power signals and network responses.',
  )
}
