import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { isDemo, useApi } from '../api'
import { DEMO_EMAIL, DEMO_PASSWORD } from '../api/demo'

export function Login() {
  const api = useApi()
  const [email, setEmail] = useState(isDemo ? DEMO_EMAIL : '')
  const [password, setPassword] = useState(isDemo ? DEMO_PASSWORD : '')
  const login = useMutation({
    mutationFn: () => api.login(email, password),
    onSuccess: (me, _vars, _result, { client }) => client.setQueryData(['me'], me),
  })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    login.mutate()
  }

  return (
    <main className="login">
      <h1>Sign in</h1>
      {isDemo && <p className="muted">This is a demo with made-up data. The form is already filled in.</p>}
      <form onSubmit={submit}>
        <label>
          Email
          <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Password
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {login.isError && (
          <p className="error-text" role="alert">
            {login.error.message}
          </p>
        )}
        <button type="submit" className="primary" disabled={login.isPending}>
          {login.isPending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  )
}
