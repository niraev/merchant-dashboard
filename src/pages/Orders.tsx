import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import type { FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useApi } from '../api'
import { Filter } from '../components/Filter'
import { Plan } from '../components/Plan'
import { ErrorBox, Loading } from '../components/States'
import { moment, money } from '../format'

export function Orders() {
  const api = useApi()
  const [params, setParams] = useSearchParams()
  const status = params.get('status') ?? ''
  const customer_id = params.get('customer') ?? ''

  const list = useInfiniteQuery({
    queryKey: ['orders', { status, customer_id }],
    queryFn: ({ pageParam }) => api.orders({ status, customer_id }, pageParam),
    initialPageParam: '',
    getNextPageParam: (last) => last.next_cursor || undefined,
  })
  const orders = list.data?.pages.flatMap((p) => p.orders) ?? []

  const search = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const value = new FormData(event.currentTarget).get('customer')
    setParams((old) => {
      const next = new URLSearchParams(old)
      if (typeof value === 'string' && value.trim()) next.set('customer', value.trim())
      else next.delete('customer')
      return next
    })
  }

  return (
    <>
      <h1>Orders</h1>
      <SummaryRow />
      <div className="toolbar">
        <Filter name="status" label="Filter by status" options={[['', 'All'], ['active', 'Active'], ['completed', 'Completed']]} />
        <form onSubmit={search} role="search">
          {/* The key resets the box when the URL changes, for example with the Back button. */}
          <input
            key={customer_id}
            name="customer"
            type="search"
            defaultValue={customer_id}
            placeholder="Customer id"
            aria-label="Customer id"
          />
          <button type="submit">Search</button>
        </form>
      </div>

      {list.isPending ? (
        <Loading what="orders" />
      ) : list.isError && orders.length === 0 ? (
        <ErrorBox error={list.error} onRetry={() => void list.refetch()} />
      ) : orders.length === 0 ? (
        <p className="state">
          {status || customer_id ? 'No orders match this filter.' : 'No orders yet. They show up here as soon as the API creates one.'}
        </p>
      ) : (
        <>
          <div className="scroll">
            <table role="table" className="orders">
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader" scope="col">Order</th>
                  <th role="columnheader" scope="col">Customer</th>
                  <th role="columnheader" scope="col" className="end">
                    Total
                  </th>
                  <th role="columnheader" scope="col">Payments</th>
                  <th role="columnheader" scope="col">Created</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {orders.map((o) => (
                  <tr role="row" key={o.id}>
                    <td role="cell">
                      <Link to={`/orders/${o.id}`}>
                        <code>{o.id.slice(0, 8)}</code>
                      </Link>
                    </td>
                    <td role="cell">{o.customer_id}</td>
                    <td role="cell" className="end number">
                      {money(o.total_cents, o.currency)}
                    </td>
                    <td role="cell">
                      <Plan installments={o.installments} />
                    </td>
                    <td role="cell">{moment(o.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {list.isError && <ErrorBox error={list.error} />}
          {list.hasNextPage && (
            <button type="button" className="more" onClick={() => void list.fetchNextPage()} disabled={list.isFetchingNextPage}>
              {list.isFetchingNextPage ? 'Loading…' : 'Show more orders'}
            </button>
          )}
        </>
      )}
    </>
  )
}

function SummaryRow() {
  const api = useApi()
  const summary = useQuery({ queryKey: ['summary'], queryFn: () => api.summary() })
  if (!summary.data) return null // the list below reports errors; this is extra
  return (
    <div className="summary">
      {summary.data.totals.map((t) => (
        <dl key={t.currency} aria-label={`${t.currency} totals`}>
          <div>
            <dt>Collected ({t.currency})</dt>
            <dd>{money(t.collected_cents, t.currency)}</dd>
          </div>
          <div>
            <dt>Still to come</dt>
            <dd>{money(t.outstanding_cents, t.currency)}</dd>
          </div>
          <div>
            <dt>Late</dt>
            <dd className={t.overdue_cents > 0 ? 'late-text' : ''}>{money(t.overdue_cents, t.currency)}</dd>
          </div>
        </dl>
      ))}
      {summary.data.events.dead > 0 && (
        <p className="notice">
          {summary.data.events.dead} webhooks could not be delivered. <Link to="/webhooks?status=dead">Review them</Link>
        </p>
      )}
    </div>
  )
}
