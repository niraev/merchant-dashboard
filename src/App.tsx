import { QueryCache, QueryClient, QueryClientProvider, useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { HashRouter, Link, NavLink, Route, Routes } from 'react-router'
import { ApiError, isDemo, useApi } from './api'
import { ErrorBox, Loading } from './components/States'
import { Events } from './pages/Events'
import { Login } from './pages/Login'
import { OrderDetail } from './pages/OrderDetail'
import { Orders } from './pages/Orders'

function createQueryClient(): QueryClient {
  const client = new QueryClient({
    queryCache: new QueryCache({
      // Any request can find out that the session ended. Marking "me" as
      // signed out sends the user back to the sign-in form from every screen.
      onError: (error) => {
        if (error instanceof ApiError && error.status === 401) client.setQueryData(['me'], null)
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 5_000,
        // Trying again helps when the server had a problem, not when it said no.
        retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
      },
    },
  })
  return client
}

export function App() {
  const [client] = useState(createQueryClient)
  return (
    <QueryClientProvider client={client}>
      <HashRouter>
        <Gate />
      </HashRouter>
    </QueryClientProvider>
  )
}

/** Shows the sign-in form until there is a session. */
function Gate() {
  const api = useApi()
  const me = useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return await api.me()
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null // signed out, not a failure
        throw error
      }
    },
    staleTime: Infinity,
  })

  if (me.isPending) return <Loading what="dashboard" />
  if (me.isError) return <ErrorBox error={me.error} onRetry={() => void me.refetch()} />
  if (!me.data) return <Login />
  return <Shell email={me.data.email} />
}

function Shell({ email }: { email: string }) {
  const api = useApi()
  const logout = useMutation({
    mutationFn: () => api.logout(),
    onSuccess: (_data, _vars, _result, { client }) => {
      client.setQueryData(['me'], null)
      // Drop all the rest: the next person on this computer must not see it.
      client.removeQueries({ predicate: (query) => query.queryKey[0] !== 'me' })
    },
  })

  return (
    <>
      {isDemo && (
        <aside className="demo-note" aria-label="About this demo">
          Demo with made-up data. It runs in your browser and resets when you reload.{' '}
          <a href="https://github.com/niraev/merchant-dashboard">Source code</a>
        </aside>
      )}
      <header className="top">
        <Link to="/" className="brand">
          <span className="plan" aria-hidden="true">
            <i className="paid" />
            <i className="paid" />
            <i className="paid" />
            <i />
          </span>
          Merchant dashboard
        </Link>
        <nav aria-label="Main">
          <NavLink to="/" end>
            Orders
          </NavLink>
          <NavLink to="/webhooks">Webhooks</NavLink>
        </nav>
        <div className="who">
          <span>{email}</span>
          <button type="button" onClick={() => logout.mutate()} disabled={logout.isPending}>
            Sign out
          </button>
        </div>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Orders />} />
          <Route path="/orders/:id" element={<OrderDetail />} />
          <Route path="/webhooks" element={<Events />} />
          <Route
            path="*"
            element={
              <p className="state">
                This page does not exist. <Link to="/">Go to orders</Link>
              </p>
            }
          />
        </Routes>
      </main>
    </>
  )
}
