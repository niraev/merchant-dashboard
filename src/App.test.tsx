import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { ApiError, ApiProvider, type Api } from './api'
import { createDemoApi } from './api/demo'
import { App } from './App'

beforeEach(() => {
  window.location.hash = ''
})

function start(overrides: Partial<Api> = {}) {
  const api = { ...createDemoApi({ delay: 0 }), ...overrides }
  render(
    <ApiProvider value={api}>
      <App />
    </ApiProvider>,
  )
  return userEvent.setup()
}

async function signIn(user: ReturnType<typeof userEvent.setup>, password = 'demo') {
  await user.type(await screen.findByLabelText('Email'), 'demo@example.com')
  await user.type(screen.getByLabelText('Password'), password)
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
}

it('explains a wrong password and stays on the form', async () => {
  await signIn(start(), 'nope')
  expect(await screen.findByRole('alert')).toHaveTextContent('wrong email or password')
  expect(screen.queryByRole('heading', { name: 'Orders' })).not.toBeInTheDocument()
})

it('shows orders after signing in and removes them after signing out', async () => {
  const user = start()
  await signIn(user)
  expect(within(await screen.findByRole('table')).getAllByRole('row')).toHaveLength(21)
  await user.click(screen.getByRole('button', { name: 'Show more orders' }))
  expect(await screen.findAllByRole('row')).toHaveLength(41)
  await user.click(screen.getByRole('button', { name: 'Sign out' }))
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  expect(screen.queryByRole('table')).not.toBeInTheDocument()
})

it('goes back to the sign-in form when the session ends', async () => {
  const user = start({ events: () => Promise.reject(new ApiError(401, 'sign in first')) })
  await signIn(user)
  await user.click(await screen.findByRole('link', { name: 'Webhooks' }))
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
})

it('lets the user try again after a server error', async () => {
  const real = createDemoApi({ delay: 0 })
  const orders = vi.fn<Api['orders']>().mockRejectedValueOnce(new ApiError(400, 'invalid cursor')).mockImplementation(real.orders)
  const user = start({ ...real, orders })
  await signIn(user)
  expect(await screen.findByRole('alert')).toHaveTextContent('invalid cursor')
  await user.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('table')).toBeInTheDocument()
})
