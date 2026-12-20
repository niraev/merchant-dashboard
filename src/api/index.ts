import { createContext, useContext } from 'react'
import type { Api } from './types'

export const isDemo = import.meta.env.VITE_DEMO === 'true'

const ApiContext = createContext<Api | null>(null)
export const ApiProvider = ApiContext.Provider

export function useApi(): Api {
  const api = useContext(ApiContext)
  if (!api) throw new Error('ApiProvider is missing')
  return api
}

export * from './types'
