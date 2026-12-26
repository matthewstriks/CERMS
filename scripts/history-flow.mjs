// Runs only against the disposable, fully intercepted pagination fixture.
import { expect } from 'playwright/test'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export async function historyFlow({ app, page, queries, controls, uid, club }) {
  await expect(page.getByRole('heading', { level: 1, name: 'History', exact: true })).toBeVisible()
  const sections = page.getByRole('group', { name: 'History sections', exact: true })
  await expect(sections.getByRole('button')).toHaveCount(2)
  for (const name of ['New sale', 'Discount codes', 'Tax & receipts', 'Refresh POS'])
    await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0)
  await expect(page.locator('main table tbody tr')).toHaveCount(50)
  await sections.getByRole('button', { name: 'Activity & rentals', exact: true }).click()
  const rows = page.locator('.activity-history tbody tr')
  await expect(rows).toHaveCount(50)
  await page.getByLabel('History rental product', { exact: true }).fill('Hourly rental')
  await page.getByLabel('History assigned room/number', { exact: true }).fill('#50')
  await page.getByLabel('History visit status', { exact: true }).selectOption('ended')
  await page.getByRole('button', { name: 'Search activity', exact: true }).click()
  await expect(rows).toHaveCount(50)
  await expect(rows.first()).toContainText('Member 100')
  await expect(page.locator('.activity-history')).toContainText('Saved Original Name')
  await expect(page.locator('.activity-history')).toContainText('Saved Receipt Name')
  await expect(page.locator('.activity-history')).toContainText('Unavailable member')
  await expect(page.locator('.activity-history')).not.toContainText('Private Foreign Name')
  await expect(page.locator('.activity-history')).not.toContainText('Hourly rental premium')
  const range = page.getByRole('group', { name: 'activity history pagination', exact: true })
  await expect(range).toContainText('Page 1')
  await page.getByRole('button', { name: 'Next activity history page', exact: true }).click()
  await expect(range).toContainText('Page 2')
  await expect(rows).toHaveCount(50)
  await page.getByRole('button', { name: 'Next activity history page', exact: true }).click()
  await expect(rows).toHaveCount(5)
  await expect(
    page.getByRole('button', { name: 'Next activity history page', exact: true }),
  ).toBeDisabled()
  await expect(page.locator('.activity-history')).toContainText('105 matching activities loaded')
  await expect(page.locator('.activity-history')).toContainText(
    'All saved activity has been searched',
  )
  await page.getByRole('button', { name: 'Previous activity history page', exact: true }).click()
  await expect(rows).toHaveCount(50)
  await page.getByRole('button', { name: 'Previous activity history page', exact: true }).click()
  await page.screenshot({ path: join(tmpdir(), 'cerms-activity-history.png') })

  // Exact assignment and exact product matching must not include 150 or another product.
  await page.getByLabel('History assigned room/number', { exact: true }).fill('150')
  await page.getByRole('button', { name: 'Search activity', exact: true }).click()
  await expect(rows).toHaveCount(50)
  await expect(rows.first()).toContainText('150')
  await page.getByLabel('History assigned room/number', { exact: true }).fill('not-assigned')
  controls.delayActivity = true
  await page.getByRole('button', { name: 'Search activity', exact: true }).click()
  await page.getByRole('button', { name: 'Cancel activity search', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Search activity', exact: true })).toBeEnabled({
    timeout: 1500,
  })
  await expect(page.locator('.activity-history')).toContainText('Activity search canceled.')
  await expect(
    page.getByText('No saved activity matches these filters.', { exact: true }),
  ).toHaveCount(0)
  controls.delayActivity = false
  await page.getByRole('button', { name: 'Retry activity search', exact: true }).click()
  await expect(
    page.getByText('No saved activity matches these filters.', { exact: true }),
  ).toBeVisible()
  await expect(rows).toHaveCount(0)

  // Missing historical names are reported as unresolved, rather than a false complete negative.
  await page.getByLabel('History assigned room/number', { exact: true }).fill('50')
  await page.getByLabel('History member search', { exact: true }).fill('No Such Member')
  await page.getByRole('button', { name: 'Search activity', exact: true }).click()
  await expect(page.locator('.activity-history')).toContainText('No verified member matches.')
  await expect(
    page.getByText('No saved activity matches these filters.', { exact: true }),
  ).toHaveCount(0)
  assert.ok(
    !queries.some((q) => ['products', 'categories', 'registers'].includes(q.from[0].collectionId)),
    'Opening History must not initialize POS/catalog/register data',
  )
  assert.equal(
    await page.evaluate((key) => localStorage.getItem(key), `cerms.pos.${uid}.${club}`),
    'history-draft-sentinel',
    'History must not restore or overwrite a POS draft',
  )

  // The same lookup is available in the isolated training workspace.
  const opening = app.waitForEvent('window')
  await page.getByRole('button', { name: 'Staff training', exact: true }).click()
  const training = await opening
  await expect(
    training.getByRole('heading', { level: 1, name: 'Overview', exact: true }),
  ).toBeVisible()
  await training.getByRole('button', { name: 'Check out', exact: true }).click()
  await training
    .getByRole('navigation')
    .getByRole('button', { name: 'History', exact: true })
    .click()
  await training
    .getByRole('group', { name: 'Practice history sections', exact: true })
    .getByRole('button', { name: 'Activity & rentals', exact: true })
    .click()
  await training.getByLabel('Practice history rental product', { exact: true }).fill('Room rental')
  await training.getByLabel('Practice history assignment', { exact: true }).fill('12')
  // The seed stores the full assignment "Room 12"; literal assignment semantics stay explicit.
  await expect(training.getByText('No matching practice activity.', { exact: true })).toBeVisible()
  await training.getByLabel('Practice history assignment', { exact: true }).fill('Room 12')
  await expect(training.locator('main tbody tr')).toHaveCount(1)
  await expect(training.locator('main tbody')).toContainText('Jordan Ellis')
  await expect(training.locator('main tbody')).toContainText('Ended')
  await training.getByRole('button', { name: 'Return to live', exact: true }).click()
  console.log(
    'History passed: dedicated History-only tabs, full older activity search, exact rental/assignment matching, 50/50/5 paging, member/receipt name fallback and privacy, cancellation/retry, explicit unresolved names, preserved POS draft, and isolated training lookup. All remote effects intercepted.',
  )
}
