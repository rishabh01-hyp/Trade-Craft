// Entry point for the TradeCraft MySQL API server and scheduled maintenance runner.
import { openDatabase } from './database.mjs'
import { createApi } from './api.mjs'

let db
try { db = await openDatabase() }
catch (error) {
  console.error(`MySQL startup failed: ${error.message}\nSee README.md for database setup and .env configuration.`)
  process.exit(1)
}

// Run one-off maintenance procedures when invoked with `--maintenance`, otherwise start HTTP server.
if (process.argv.includes('--maintenance')) {
  try {
    await db.transaction(async (tx) => {
      await tx.query('CALL expire_pending(@expired)')
      await tx.query('CALL scan_inactive(?,@flagged)', [30])
      console.log((await tx.query('SELECT @expired AS expired, @flagged AS flagged')).rows[0])
    })
  } finally { await db.close() }
} else {
  const server = createApi(db)
  server.listen(4174, '127.0.0.1', () => console.log('TradeCraft MySQL API listening at http://127.0.0.1:4174'))
  // Gracefully close the HTTP server and MySQL pool on termination signals.
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => {
    server.close(async () => { await db.close(); process.exit(0) })
  })
}
