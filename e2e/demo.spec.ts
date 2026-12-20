import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Orders' })).toBeVisible()
})

test('follow a failed webhook from the notice to its delivery', async ({ page }) => {
  await page.getByRole('link', { name: 'Review them' }).click()
  const again = page.getByRole('button', { name: /^Send again, event \d+$/ })
  await expect(again).toHaveCount(3)

  const name = (await again.first().getAttribute('aria-label')) ?? ''
  const id = /\d+/.exec(name)?.[0] ?? ''
  await page.getByRole('button', { name }).click()
  await expect(again).toHaveCount(2)

  await page.getByRole('button', { name: 'All', exact: true }).click()
  const row = page.getByRole('row').filter({ hasText: `#${id}` })
  await expect(row).toContainText('Delivered') // the list refreshes by itself
})

test('filters live in the URL', async ({ page }) => {
  await page.getByRole('button', { name: 'Completed' }).click()
  await page.getByLabel('Customer id').fill('cust_ada')
  await page.getByRole('button', { name: 'Search' }).click()
  await expect(page).toHaveURL(/status=completed&customer=cust_ada/)
  const rows = page.getByRole('row').filter({ hasText: 'cust_' })
  await expect(rows.filter({ hasText: 'cust_ada' })).not.toHaveCount(0)
  await expect(rows.filter({ hasNotText: 'cust_ada' })).toHaveCount(0)
  await expect(rows.filter({ hasNotText: '4 of 4 paid' })).toHaveCount(0)
  await page.goBack()
  await expect(page).not.toHaveURL(/customer=/)
  await expect(page.getByLabel('Customer id')).toHaveValue('')
})

test('an order shows its schedule and its webhooks', async ({ page }) => {
  await page.getByRole('table').getByRole('link').first().click()
  await expect(page.getByRole('listitem')).toHaveCount(4)
  await expect(page.getByRole('cell', { name: /order\.created/ })).toBeVisible()
})

test('has no accessibility errors and does not scroll sideways', async ({ page }) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    for (const path of ['/', '/webhooks']) {
      await page.evaluate((p) => (location.hash = p), path)
      await expect(page.getByRole('table')).toBeVisible()
      const { violations } = await new AxeBuilder({ page }).analyze()
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(extra, `${path} is wider than the screen`).toBeLessThanOrEqual(0)
    }
  }
})
