import { useMutation } from '@tanstack/react-query'
import { Link } from 'react-router'
import { useApi, type WebhookEvent } from '../api'
import { moment } from '../format'

const LABEL = { pending: 'Waiting', delivered: 'Delivered', dead: 'Failed' } as const

// The roles repeat what a table already means. Browsers drop that meaning when
// CSS turns the rows into cards on a phone.
export function EventTable({ events, showOrder = true }: { events: WebhookEvent[]; showOrder?: boolean }) {
  return (
    <div className="scroll">
      <table role="table" className="events">
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">Event</th>
            {showOrder && <th role="columnheader" scope="col">Order</th>}
            <th role="columnheader" scope="col">Status</th>
            <th role="columnheader" scope="col">Created</th>
            <th role="columnheader" scope="col">
              <span className="sr-only">Action</span>
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {events.map((e) => (
            <tr role="row" key={e.id}>
              <td role="cell">
                <code>{e.type}</code> <span className="muted">#{e.id}</span>
              </td>
              {showOrder && (
                <td role="cell">
                  <Link to={`/orders/${e.order_id}`}>
                    <code>{e.order_id.slice(0, 8)}</code>
                  </Link>
                </td>
              )}
              <td role="cell">
                <span className={`tag ${e.status}`}>{LABEL[e.status]}</span>{' '}
                <span className="muted">
                  {e.attempts === 0 ? 'not sent yet' : e.attempts === 1 ? '1 try' : `${String(e.attempts)} tries`}
                </span>
                {e.last_error && <div className="error-text">{e.last_error}</div>}
              </td>
              <td role="cell">{moment(e.created_at)}</td>
              <td role="cell" className="end">{e.status === 'dead' && <RetryButton id={e.id} />}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function RetryButton({ id }: { id: number }) {
  const api = useApi()
  const retry = useMutation({
    mutationFn: () => api.retry(id),
    // Reload on failure too: "already retried" means our list is old.
    onSettled: (_data, _error, _vars, _result, { client }) =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['events'] }),
        client.invalidateQueries({ queryKey: ['summary'] }),
      ]),
  })
  return (
    <>
      <button type="button" onClick={() => retry.mutate()} disabled={retry.isPending} aria-label={`Send again, event ${String(id)}`}>
        {retry.isPending ? 'Sending…' : 'Send again'}
      </button>
      {retry.isError && (
        <div className="error-text" role="alert">
          {retry.error.message}
        </div>
      )}
    </>
  )
}
