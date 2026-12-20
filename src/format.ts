import type { Installment } from './api/types'

// Amounts stay integer cents everywhere. They become a decimal number only
// here, at the last moment, to be shown.
export function money(cents: number, currency: string): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100)
}

// A due date is a calendar day, sent as midnight UTC. Shown in local time it
// would be the day before for everyone west of London, so it is read as UTC.
const dayFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' })
export const day = (iso: string) => dayFormat.format(new Date(iso))

// A moment, such as "paid at", is shown in the reader's own time zone.
const momentFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' })
export const moment = (iso: string) => momentFormat.format(new Date(iso))

export function isOverdue(i: Installment, now = Date.now()): boolean {
  return i.status === 'pending' && i.due_date.slice(0, 10) < new Date(now).toISOString().slice(0, 10)
}
