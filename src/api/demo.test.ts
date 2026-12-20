import { beforeEach, describe, expect, it } from 'vitest'
import { createDemoApi, DEMO_EMAIL, DEMO_PASSWORD, seed, split } from './demo'
import type { Api } from './types'

let clock = Date.parse('2026-03-10T12:00:00Z')
let api: Api

beforeEach(async () => {
  clock = Date.parse('2026-03-10T12:00:00Z')
  api = createDemoApi({ now: () => clock, delay: 0 })
  await api.login(DEMO_EMAIL, DEMO_PASSWORD)
})

// The same rules the Go tests check, so the demo doesn't show something the
// real API would never send.
describe('made-up data follows the rules of the API', () => {
  const { orders, events } = seed(clock)

  it('splits every total exactly', () => {
    expect(split(10_003)).toEqual([2_503, 2_500, 2_500, 2_500])
    for (const o of orders) expect(o.installments.reduce((sum, i) => sum + i.amount_cents, 0)).toBe(o.total_cents)
  })

  it('pays in order and completes with the last payment', () => {
    for (const o of orders) {
      const paid = o.installments.map((i) => i.status === 'paid')
      expect(paid).toEqual([...paid].sort((a, b) => Number(b) - Number(a)))
      expect(o.status === 'completed').toBe(paid.every(Boolean))
    }
  })

  it('has unique ids and something to show on every screen', () => {
    expect(new Set(orders.map((o) => o.id)).size).toBe(orders.length)
    expect(new Set(events.map((e) => e.id)).size).toBe(events.length)
    expect(new Set(events.map((e) => e.status))).toEqual(new Set(['pending', 'delivered', 'dead']))
  })
})

it('needs a session', async () => {
  await api.logout()
  await expect(api.orders({}, '')).rejects.toMatchObject({ status: 401 })
  await expect(api.login(DEMO_EMAIL, 'wrong')).rejects.toMatchObject({ status: 401 })
})

it('pages through every order once', async () => {
  const seen: string[] = []
  let cursor = ''
  do {
    const page = await api.orders({}, cursor)
    seen.push(...page.orders.map((o) => o.id))
    cursor = page.next_cursor
  } while (cursor)
  expect(seen).toHaveLength(48)
  expect(new Set(seen).size).toBe(48)
})

it('delivers an event after a retry, and refuses a second retry', async () => {
  const { events } = await api.events({ status: 'dead' }, '')
  const id = events[0]?.id ?? 0
  expect((await api.retry(id)).status).toBe('pending')
  await expect(api.retry(id)).rejects.toMatchObject({ status: 409 })
  clock += 2_000
  expect((await api.events({ status: 'dead' }, '')).events.map((e) => e.id)).not.toContain(id)
})
