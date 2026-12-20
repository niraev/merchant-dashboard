import { ApiError, type Api, type CurrencyTotal, type Order, type WebhookEvent } from './types'

// The public demo has no server. This keeps made-up data in memory and
// follows the same rules as the Go API, so the screens can't tell the
// difference. Reloading the page starts over.

export const DEMO_EMAIL = 'demo@example.com'
export const DEMO_PASSWORD = 'demo'

const DAY = 86_400_000
const PAGE = 20
const CUSTOMERS = ['ada', 'ben', 'cem', 'dina', 'emre', 'fay', 'gus']
const TOTALS = [12_999, 4_500, 8_250, 24_000, 6_175, 31_050, 10_003]

/** Splits like the API does: leftover cents go to the first payment. */
export function split(total: number): number[] {
  const base = Math.floor(total / 4)
  return [base + (total % 4), base, base, base]
}

export function seed(now: number): { orders: Order[]; events: WebhookEvent[] } {
  const orders: Order[] = []
  const events: WebhookEvent[] = []
  const at = (ms: number) => new Date(ms).toISOString()

  for (let i = 0; i < 48; i++) {
    const created = now - (47 - i) * 1.6 * DAY - 2 * 3_600_000
    const total = TOTALS[i % TOTALS.length] ?? 5_000
    const missedLast = i % 9 === 4 // some customers are late with one payment
    const id = ((i + 1) * 2_654_435_761).toString(16).padStart(12, '0').slice(-12)
    const firstDue = Math.floor(created / DAY) * DAY
    const order: Order = {
      id,
      customer_id: `cust_${CUSTOMERS[(i * 3) % CUSTOMERS.length] ?? 'ada'}`,
      total_cents: total,
      currency: i % 5 === 2 ? 'CAD' : 'USD',
      status: 'active',
      created_at: at(created),
      installments: [],
    }
    const record = (type: WebhookEvent['type'], ms: number) => {
      events.push({
        id: 0, type, order_id: id, status: 'delivered', attempts: 1, created_at: at(ms), delivered_at: at(ms + 900),
      })
    }
    record('order.created', created)

    const dueSoFar = split(total).filter((_, n) => firstDue + n * 14 * DAY <= now).length
    const paid = missedLast && dueSoFar > 1 ? dueSoFar - 1 : dueSoFar
    split(total).forEach((amount, n) => {
      const due = firstDue + n * 14 * DAY
      const paidAt = Math.max(created + 60_000, due + 9 * 3_600_000)
      const isPaid = n < paid && paidAt <= now
      order.installments.push({
        seq: n + 1, amount_cents: amount, due_date: at(due), status: isPaid ? 'paid' : 'pending',
        ...(isPaid ? { paid_at: at(paidAt) } : {}),
      })
      if (isPaid) record('installment.paid', paidAt)
    })
    const last = order.installments[3]
    if (last?.status === 'paid') {
      order.status = 'completed'
      record('order.completed', Date.parse(last.paid_at ?? ''))
    }
    orders.push(order)
  }

  events.sort((a, b) => a.created_at.localeCompare(b.created_at))
  events.forEach((e, i) => (e.id = i + 1))
  // The merchant's server was down for a while: three events were given up on
  // and the newest one is still being retried.
  for (const [offset, error] of [[9, 'merchant returned HTTP 503'], [8, 'merchant returned HTTP 503'], [7, 'connection refused']] as const) {
    const e = events.at(-offset)
    if (e) Object.assign(e, { status: 'dead', attempts: 8, last_error: error, delivered_at: undefined })
  }
  const newest = events.at(-1)
  if (newest) {
    Object.assign(newest, {
      status: 'pending', attempts: 2, last_error: 'merchant returned HTTP 500', delivered_at: undefined, next_attempt_at: at(now + 8_000),
    })
  }
  orders.reverse()
  events.reverse()
  return { orders, events }
}

function page<T>(rows: T[], cursor: string, key: (row: T) => string): { rows: T[]; next: string } {
  const start = cursor ? rows.findIndex((r) => key(r) === cursor) + 1 : 0
  const rest = rows.slice(start)
  const shown = rest.slice(0, PAGE)
  const last = shown.at(-1)
  return { rows: shown, next: rest.length > PAGE && last ? key(last) : '' }
}

export function createDemoApi({ now = Date.now, delay = 250 } = {}): Api {
  const { orders, events } = seed(now())
  let signedIn = false

  /** Plays the webhook worker: deliver whatever is due. */
  const deliverDue = () => {
    for (const e of events) {
      if (e.status === 'pending' && Date.parse(e.next_attempt_at ?? '') <= now()) {
        Object.assign(e, {
          status: 'delivered', attempts: e.attempts + 1, last_error: undefined, next_attempt_at: undefined,
          delivered_at: new Date(now()).toISOString(),
        })
      }
    }
  }

  const answer = async <T>(fn: () => T, isPrivate = true): Promise<T> => {
    await new Promise((resolve) => setTimeout(resolve, delay))
    if (isPrivate && !signedIn) throw new ApiError(401, 'sign in first')
    deliverDue()
    return structuredClone(fn()) // callers get a copy, like JSON from a server
  }

  return {
    login: (email, password) =>
      answer(() => {
        if (email !== DEMO_EMAIL || password !== DEMO_PASSWORD) throw new ApiError(401, 'wrong email or password')
        signedIn = true
        return { email }
      }, false),
    logout: () => answer(() => void (signedIn = false), false),
    me: () => answer(() => ({ email: DEMO_EMAIL })),
    summary: () =>
      answer(() => {
        const totals = new Map<string, CurrencyTotal>()
        const today = Math.floor(now() / DAY) * DAY
        for (const o of orders) {
          const t = totals.get(o.currency) ?? {
            currency: o.currency, ordered_cents: 0, collected_cents: 0, outstanding_cents: 0, overdue_cents: 0,
          }
          totals.set(o.currency, t)
          for (const i of o.installments) {
            t.ordered_cents += i.amount_cents
            if (i.status === 'paid') t.collected_cents += i.amount_cents
            else {
              t.outstanding_cents += i.amount_cents
              if (Date.parse(i.due_date) < today) t.overdue_cents += i.amount_cents
            }
          }
        }
        const count = (status: string) => events.filter((e) => e.status === status).length
        return {
          active_orders: orders.filter((o) => o.status === 'active').length,
          completed_orders: orders.filter((o) => o.status === 'completed').length,
          events: { pending: count('pending'), delivered: count('delivered'), dead: count('dead') },
          totals: [...totals.values()].sort((a, b) => a.currency.localeCompare(b.currency)),
        }
      }),
    orders: (filter, cursor) =>
      answer(() => {
        const rows = orders.filter(
          (o) => (!filter.status || o.status === filter.status) && (!filter.customer_id || o.customer_id === filter.customer_id),
        )
        const p = page(rows, cursor, (o) => o.id)
        return { orders: p.rows, next_cursor: p.next }
      }),
    order: (id) =>
      answer(() => {
        const o = orders.find((order) => order.id === id)
        if (!o) throw new ApiError(404, 'not found')
        return o
      }),
    events: (filter, cursor) =>
      answer(() => {
        const rows = events.filter(
          (e) => (!filter.status || e.status === filter.status) && (!filter.order_id || e.order_id === filter.order_id),
        )
        const p = page(rows, cursor, (e) => String(e.id))
        return { events: p.rows, next_cursor: p.next }
      }),
    retry: (id) =>
      answer(() => {
        const e = events.find((event) => event.id === id)
        if (!e) throw new ApiError(404, 'not found')
        if (e.status !== 'dead') throw new ApiError(409, 'only a dead event can be retried')
        Object.assign(e, { status: 'pending', attempts: 0, next_attempt_at: new Date(now() + 1_500).toISOString() })
        return e
      }),
  }
}
