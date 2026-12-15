import { openDatabase } from './database.mjs'
import { createApi } from './api.mjs'
import { serveFrontend } from './static.mjs'
import { access } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const production = process.argv.includes('--production')
const dist = new URL('../dist/', import.meta.url)
if (production) {
  try { await access(new URL('index.html', dist)) }
  catch {
    console.error('Production build missing. Run npm run build before npm start.')
    process.exit(1)
  }
}

let db
try { db = await openDatabase() }
catch (error) {
  console.error(`MySQL startup failed: ${error.message}\nSee README.md for database setup and .env configuration.`)
  process.exit(1)
}

if (process.argv.includes('--maintenance')) {
  try {
    await db.transaction(async (tx) => {
      await tx.query('CALL expire_pending(@expired)')
      await tx.query('CALL scan_inactive(?,@flagged)', [30])
      console.log((await tx.query('SELECT @expired AS expired, @flagged AS flagged')).rows[0])
    })
  } finally { await db.close() }
} else {
  const port = production ? Number(process.env.PORT || 4174) : 4174
  const host = production ? '0.0.0.0' : '127.0.0.1'
  const server = createApi(db, production ? {
    frontend: serveFrontend(fileURLToPath(dist)), secureCookies: true,
  } : undefined)
  server.listen(port, host, () => console.log(`TradeCraft ${production ? 'web + API' : 'API'} listening on ${host}:${port}`))
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => {
    server.close(async () => { await db.close(); process.exit(0) })
  })
}
