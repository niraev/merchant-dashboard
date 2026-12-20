import { createContext, useContext } from 'react'
import type { Api, WebhookEvent } from './types'

export const isDemo = import.meta.env.VITE_DEMO === 'true'

const ApiContext = createContext<Api | null>(null)
export const ApiProvider = ApiContext.Provider

export function useApi(): Api {
  const api = useContext(ApiContext)
  if (!api) throw new Error('ApiProvider is missing')
  return api
}

export * from './types'

/** Waiting webhooks change by themselves, so look again every 3 seconds while there are any. */
export function whileWaiting(events: WebhookEvent[] | undefined): number | false {
  return events?.some((e) => e.status === 'pending') ? 3_000 : false
}
