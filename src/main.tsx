import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ApiProvider, isDemo } from './api'
import { createDemoApi } from './api/demo'
import { httpApi } from './api/http'
import { App } from './App'
import './style.css'

const root = document.getElementById('root')
if (!root) throw new Error('#root is missing')

createRoot(root).render(
  <StrictMode>
    <ApiProvider value={isDemo ? createDemoApi() : httpApi}>
      <App />
    </ApiProvider>
  </StrictMode>,
)
