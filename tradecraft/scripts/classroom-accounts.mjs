import { databaseConfig, openDatabase } from '../server/database.mjs'
import { provisionClassroomAccounts } from '../server/classroomAccounts.mjs'

const config = databaseConfig()
if (!['127.0.0.1', '::1', 'localhost'].includes(config.host)) {
  throw new Error('Provision classroom accounts only on a local MySQL server.')
}
const db = await openDatabase(config)
try {
  await provisionClassroomAccounts(db, [process.env.TRADECRAFT_RISHABH_PASSWORD, process.env.TRADECRAFT_NISHANT_PASSWORD])
  console.log('Both classroom accounts are ready.')
} finally { await db.close() }
