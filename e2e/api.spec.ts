import { expect, test, type APIRequestContext } from '@playwright/test'

// Runs against docker-compose.yml: the real Go API, Postgres and nginx.
// There the merchant is unreachable and the API gives up after one attempt,
// so every webhook fails at first.

const API = process.env.API_URL ?? 'http://localhost:8080'

async function createOrder(request: APIRequestContext, customer: string) {
  const res = await request.post(`${API}/orders`, { data: { customer_id: customer, total_cents: 10_003, currency: 'USD' } })
  expect(res.status()).toBe(201)
  return (await res.json()) as { id: string }
}

test('wrong password, then an order from the API on screen', async ({ page, request }) => {
  const customer = `e2e_${String(Date.now())}`
  const { id } = await createOrder(request, customer)
  expect((await request.post(`${API}/orders/${id}/installments/1/pay`)).status()).toBe(200)

  await page.goto('/')
  await page.getByLabel('Email').fill('demo@example.com')
  await page.getByLabel('Password').fill('wrong')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert')).toHaveText('wrong email or password')
  await page.getByLabel('Password').fill('local-demo-only')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await page.getByLabel('Customer id').fill(customer)
  await page.getByRole('button', { name: 'Search' }).click()
  const row = page.getByRole('row').filter({ hasText: customer })
  await expect(row).toContainText('$100.03')
  await expect(row).toContainText('1 of 4 paid')

  await row.getByRole('link').click()
  await expect(page.getByRole('listitem').first()).toContainText('$25.03') // the extra cents
  await expect(page.getByText('Failed').first()).toBeVisible({ timeout: 10_000 })

  // The session survives a reload, and page scripts can't read the cookie.
  await page.reload()
  await expect(page.getByRole('heading', { name: /^Order/ })).toBeVisible()
  expect(await page.evaluate(() => document.cookie)).toBe('')

  // "Send again" puts it back in the queue. It fails again, with a new try.
  const again = page.getByRole('button', { name: /^Send again/ }).first()
  const reply = page.waitForResponse((r) => r.url().endsWith('/retry'))
  await again.click()
  expect((await reply).status()).toBe(200)

  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  expect((await page.request.get('/dashboard/orders')).status()).toBe(401)
})
