import { describe, expect, it } from 'vitest'
import { day, isOverdue, money } from './format'

describe('money', () => {
  it.each([
    [12_999, 'USD', '$129.99'],
    [5, 'USD', '$0.05'],
    [0, 'USD', '$0.00'],
    [400_000_000, 'CAD', 'CA$4,000,000.00'],
  ])('shows %i %s as %s', (cents, currency, text) => {
    expect(money(cents, currency)).toBe(text)
  })
})

it('keeps the due day for readers west of London', () => {
  expect(new Date().getTimezoneOffset()).toBeGreaterThan(0) // the tests run in Toronto time
  expect(day('2026-03-01T00:00:00Z')).toBe('Mar 1, 2026')
})

it('is late only after the due day has ended', () => {
  const i = { seq: 1, amount_cents: 1, due_date: '2026-03-01T00:00:00Z', status: 'pending' as const }
  expect(isOverdue(i, Date.parse('2026-03-01T23:59:59Z'))).toBe(false)
  expect(isOverdue(i, Date.parse('2026-03-02T00:00:00Z'))).toBe(true)
  expect(isOverdue({ ...i, status: 'paid' }, Date.parse('2026-04-01T00:00:00Z'))).toBe(false)
})
