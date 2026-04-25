import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import client from './api/client'
import { loadRuntimeConfig, getRuntimeConfigWithDefaults } from './config/runtimeConfig'

async function bootstrap() {
  try {
    await loadRuntimeConfig()

    const cfg = getRuntimeConfigWithDefaults()

    // Set axios base URL and default timeout from runtime config
    client.defaults.baseURL = cfg.apiBaseUrl
    client.defaults.timeout = cfg.apiTimeoutMs

    ReactDOM.createRoot(document.getElementById('root')!).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    )
  } catch (e) {
    console.error('Runtime config load failed:', e)
    document.body.innerHTML = `
      <div style="font-family:Segoe UI,Arial; padding:24px">
        <h2>FetchUI failed to start</h2>
        <p>Could not load <b>runtime-config.json</b>.</p>
        <p>Check deployment location and caching rules.</p>
        <pre>${String(e)}</pre>
      </div>
    `
  }
}

bootstrap()