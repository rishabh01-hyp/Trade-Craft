import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { setTimeout as delay } from 'node:timers/promises'

const api = 'http://127.0.0.1:4174'
const proxy = { '/api': { target: api, changeOrigin: false } }
const waitForApi = {
  name: 'tradecraft-api-ready',
  async configureServer() {
    const deadline = Date.now() + 20_000
    while (Date.now() < deadline) {
      try {
        const response = await fetch(`${api}/api/session`, { signal: AbortSignal.timeout(1000) })
        await response.body?.cancel()
        if (response.ok) return
      } catch { /* The API may still be opening its MySQL connection. */ }
      await delay(250)
    }
    throw new Error('TradeCraft API did not start. Run npm run dev and check the [api] logs for MySQL errors.')
  },
}
export default defineConfig({
  plugins: [waitForApi, react()],
  server: { proxy },
  preview: { proxy },
})
