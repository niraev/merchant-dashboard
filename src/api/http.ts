import { ApiError, type Api } from './types'

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/dashboard${path}`, {
      method,
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? null : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection.')
  }
  if (res.status === 204) return undefined as T
  // A proxy in front of the API can answer with HTML, so don't assume JSON.
  const data: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    const message = (data as { error?: string } | null)?.error
    throw new ApiError(res.status, message ?? `The server answered with an error (${String(res.status)}).`)
  }
  return data as T
}

function query(params: Record<string, string | undefined>): string {
  const q = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) if (value) q.set(key, value)
  const s = q.toString()
  return s ? `?${s}` : ''
}

export const httpApi: Api = {
  login: (email, password) => request('POST', '/login', { email, password }),
  logout: () => request('POST', '/logout'),
  me: () => request('GET', '/me'),
  summary: () => request('GET', '/summary'),
  orders: (filter, cursor) => request('GET', `/orders${query({ ...filter, cursor })}`),
  order: (id) => request('GET', `/orders/${encodeURIComponent(id)}`),
  events: (filter, cursor) => request('GET', `/events${query({ ...filter, cursor })}`),
  retry: (id) => request('POST', `/events/${String(id)}/retry`),
}
