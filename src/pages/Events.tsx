import { useInfiniteQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { useApi } from '../api'
import { EventTable } from '../components/EventTable'
import { Filter } from '../components/Filter'
import { ErrorBox, Loading } from '../components/States'

export function Events() {
  const api = useApi()
  const status = useSearchParams()[0].get('status') ?? ''
  const list = useInfiniteQuery({
    queryKey: ['events', { status }],
    queryFn: ({ pageParam }) => api.events({ status }, pageParam),
    initialPageParam: '',
    getNextPageParam: (last) => last.next_cursor || undefined,
    // Waiting events change by themselves, so look again while there are any.
    refetchInterval: (query) =>
      query.state.data?.pages.some((p) => p.events.some((e) => e.status === 'pending')) ? 3_000 : false,
  })
  const events = list.data?.pages.flatMap((p) => p.events) ?? []

  return (
    <>
      <h1>Webhooks</h1>
      <p className="muted">
        Every order change is sent to your server. A failed one is tried 8 times with growing pauses. After that you can send it again
        here.
      </p>
      <div className="toolbar">
        <Filter
          name="status"
          label="Filter by status"
          options={[['', 'All'], ['dead', 'Failed'], ['pending', 'Waiting'], ['delivered', 'Delivered']]}
        />
      </div>
      {list.isPending ? (
        <Loading what="webhooks" />
      ) : list.isError && events.length === 0 ? (
        <ErrorBox error={list.error} onRetry={() => void list.refetch()} />
      ) : events.length === 0 ? (
        <p className="state">{status === 'dead' ? 'No failed webhooks. Everything was delivered.' : 'No webhooks here yet.'}</p>
      ) : (
        <>
          <EventTable events={events} />
          {list.isError && <ErrorBox error={list.error} />}
          {list.hasNextPage && (
            <button type="button" className="more" onClick={() => void list.fetchNextPage()} disabled={list.isFetchingNextPage}>
              {list.isFetchingNextPage ? 'Loading…' : 'Show more webhooks'}
            </button>
          )}
        </>
      )}
    </>
  )
}
