// The shapes the Go API sends. Field names match its JSON.

export interface Installment {
  seq: number
  amount_cents: number
  due_date: string // midnight UTC of the due day
  status: 'pending' | 'paid'
  paid_at?: string
}

export interface Order {
  id: string
  customer_id: string
  total_cents: number
  currency: string
  status: 'active' | 'completed'
  created_at: string
  installments: Installment[]
}

export type EventStatus = 'pending' | 'delivered' | 'dead'

export interface WebhookEvent {
  id: number
  type: 'order.created' | 'installment.paid' | 'order.completed'
  order_id: string
  status: EventStatus
  attempts: number
  last_error?: string
  created_at: string
  next_attempt_at?: string
  delivered_at?: string
}

export interface CurrencyTotal {
  currency: string
  ordered_cents: number
  collected_cents: number
  outstanding_cents: number
  overdue_cents: number
}

export interface Summary {
  active_orders: number
  completed_orders: number
  events: Record<EventStatus, number>
  totals: CurrencyTotal[]
}

export interface OrderFilter {
  status?: string
  customer_id?: string
}

export interface EventFilter {
  status?: string
  order_id?: string
}

export interface OrderPage {
  orders: Order[]
  next_cursor: string
}

export interface EventPage {
  events: WebhookEvent[]
  next_cursor: string
}

/** Everything the screens need. There are two versions: http.ts and demo.ts. */
export interface Api {
  login(email: string, password: string): Promise<{ email: string }>
  logout(): Promise<void>
  me(): Promise<{ email: string }>
  summary(): Promise<Summary>
  orders(filter: OrderFilter, cursor: string): Promise<OrderPage>
  order(id: string): Promise<Order>
  events(filter: EventFilter, cursor: string): Promise<EventPage>
  retry(id: number): Promise<WebhookEvent>
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}
