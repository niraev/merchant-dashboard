import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { useApi, whileWaiting } from '../api'
import { EventTable } from '../components/EventTable'
import { ErrorBox, Loading } from '../components/States'
import { day, isOverdue, moment, money } from '../format'

export function OrderDetail() {
  const { id = '' } = useParams()
  const api = useApi()
  const order = useQuery({ queryKey: ['order', id], queryFn: () => api.order(id) })
  const events = useQuery({
    queryKey: ['events', { order_id: id }],
    queryFn: () => api.events({ order_id: id }, ''),
    refetchInterval: (query) => whileWaiting(query.state.data?.events),
  })

  if (order.isPending) return <Loading what="order" />
  if (order.isError) return <ErrorBox error={order.error} onRetry={() => void order.refetch()} />
  const o = order.data

  return (
    <>
      <p>
        <Link to="/">Back to orders</Link>
      </p>
      <h1>
        Order <code>{o.id.slice(0, 8)}</code>
      </h1>
      <p className="muted">
        {money(o.total_cents, o.currency)} {o.currency} for <Link to={`/?customer=${encodeURIComponent(o.customer_id)}`}>{o.customer_id}</Link>,
        created {moment(o.created_at)}
      </p>

      <h2>Payment schedule</h2>
      <ol className="schedule">
        {o.installments.map((i) => {
          const late = isOverdue(i)
          return (
            <li key={i.seq} className={i.status === 'paid' ? 'paid' : late ? 'late' : ''}>
              <strong className="number">{money(i.amount_cents, o.currency)}</strong>
              <span>Due {day(i.due_date)}</span>
              <span>{i.paid_at ? `Paid ${moment(i.paid_at)}` : late ? 'Late' : 'Not due yet'}</span>
            </li>
          )
        })}
      </ol>

      <h2>Webhooks</h2>
      {events.isPending ? (
        <Loading what="webhooks" />
      ) : events.isError ? (
        <ErrorBox error={events.error} onRetry={() => void events.refetch()} />
      ) : (
        <EventTable events={events.data.events} showOrder={false} />
      )}
    </>
  )
}
