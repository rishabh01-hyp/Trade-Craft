import { createServer } from 'node:http'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { checkPassword, directorySql, formatStudent, hashPassword, workspace } from './database.mjs'

// Hash session tokens with SHA-256 before storing or querying in MySQL.
const digest = (token) => createHash('sha256').update(token).digest('hex')
const cookie = (value, maxAge) => `tc_session=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}`
const sessionSeconds = 86_400 * 7
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const bookingTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/
const mysqlTime = (value) => `${value.replace('T', ' ')}:00`
const text = (s, max) => typeof s === 'string' && s.length <= max
const failure = (status, message) => Object.assign(new Error(message), { status })
function requireInput(condition) {
  if (!condition) throw failure(400, 'Invalid request fields.')
}
/**
 * Reads and parses a JSON object request body up to 16 KiB.
 * @param {import('node:http').IncomingMessage} req
 * @returns {Promise<Record<string, unknown>>}
 */
async function readJson(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') throw failure(415, 'Expected JSON.')
  let data = ''
  for await (const chunk of req) {
    data += chunk
    if (data.length > 16_384) throw failure(413, 'Request too large.')
  }
  try {
    const body = JSON.parse(data)
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error()
    return body
  } catch { throw failure(400, 'Expected a JSON object.') }
}
/**
 * Creates the HTTP request handler for the TradeCraft MySQL-backed API.
 * @param {{ query: Function, transaction: Function }} db
 * @returns {import('node:http').Server}
 */
export function createApi(db) {
  return createServer(async (req, res) => {
    const send = (status, result) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(result))
    }
    try {
      const path = new URL(req.url, 'http://localhost').pathname
      const isGet = req.method === 'GET'
      if (!isGet && req.method !== 'POST') throw failure(405, 'Method not allowed.')
      // Reject cross-origin state-changing requests based on Fetch Metadata / Origin headers.
      if (!isGet && (req.headers['sec-fetch-site'] === 'cross-site' ||
          (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host))) {
        throw failure(403, 'Cross-origin requests are not allowed.')
      }
      const body = isGet ? {} : await readJson(req)
      const token = req.headers.cookie?.match(/(?:^|;\s*)tc_session=([0-9a-f]{64})(?:;|$)/)?.[1]
      const call = (sql, params) => db.transaction((tx) => tx.query(sql, params))
      const userSql = 'SELECT a.roll_no AS rollNo, s.id, s.name FROM accounts a JOIN students s ON s.id=a.student_id'
      const user = token ? (await db.query(`${userSql} JOIN login_sessions ls ON ls.roll_no=a.roll_no
        WHERE ls.token_hash=? AND ls.expires_at > CURRENT_TIMESTAMP`, [digest(token)])).rows[0] : undefined
      async function startSession(rollNo) {
        const nextToken = randomBytes(32).toString('hex')
        await db.transaction(async (tx) => {
          await tx.query('DELETE FROM login_sessions WHERE expires_at <= CURRENT_TIMESTAMP OR token_hash=?', [token ? digest(token) : null])
          await tx.query('INSERT INTO login_sessions VALUES (?,?,CURRENT_TIMESTAMP + INTERVAL 7 DAY)', [digest(nextToken), rollNo])
        })
        res.setHeader('Set-Cookie', cookie(nextToken, sessionSeconds))
        send(200, (await db.query(`${userSql} WHERE a.roll_no=?`, [rollNo])).rows[0])
      }
      if (isGet && path === '/api/session') return send(200, user ?? null)
      if (isGet && path === '/api/students') return send(200, (await db.query(`${directorySql} ORDER BY s.name,s.id`)).rows.map(formatStudent))
      if (isGet && path.startsWith('/api/students/')) {
        const id = decodeURIComponent(path.slice('/api/students/'.length))
        return send(200, formatStudent((await db.query(`${directorySql} WHERE s.id=?`, [id])).rows[0]))
      }
      if (!isGet && path === '/api/login') {
        requireInput(text(body.rollNo, 20) && text(body.password, 128))
        const roll = body.rollNo.trim()
        const { rows: [account] } = await db.query('SELECT password_hash FROM accounts WHERE roll_no=?', [roll])
        if (!await checkPassword(body.password, account?.password_hash)) throw failure(401, 'Invalid roll number or password.')
        return await startSession(roll)
      }
      if (!isGet && path === '/api/register') {
        const { rollNo, fullName, email, password, campus, department, bio, skillsToTeach } = body
        requireInput(text(rollNo, 10) && /^\d{10}$/.test(rollNo) && text(fullName, 100) && text(email, 254) &&
          text(password, 128) && password.length >= 8 && text(campus, 60) && text(department, 60) && text(bio, 1000) &&
          Array.isArray(skillsToTeach) && skillsToTeach.length >= 1 && skillsToTeach.length <= 5 &&
          skillsToTeach.every((skill) => text(skill, 60) && skill.trim().length >= 2) &&
          new Set(skillsToTeach.map((s) => s.trim().toLowerCase())).size === skillsToTeach.length)
        await call('CALL register_student(?,?,?,?,?,?,?,?)',
          [rollNo, fullName, email, await hashPassword(password), campus, department, bio, JSON.stringify(skillsToTeach)])
        return await startSession(rollNo)
      }
      if (!isGet && path === '/api/logout') {
        if (token) await db.query('DELETE FROM login_sessions WHERE token_hash=?', [digest(token)])
        res.setHeader('Set-Cookie', cookie('', 0))
        return send(200, null)
      }
      if (!user) throw failure(401, 'Sign in to access your workspace.')
      if (isGet && path === '/api/workspace') return send(200, await workspace(db, user.id))
      if (!isGet && path === '/api/skills') {
        requireInput(text(body.name, 60) && body.name.trim().length >= 2 &&
          ['teaches','learning'].includes(body.kind) && typeof body.add === 'boolean')
        await call('CALL save_skill(?,?,?,?)', [user.id, body.name, body.kind, body.add])
      } else if (!isGet && path === '/api/bookings') {
        requireInput(text(body.teacherId, 100) && text(body.skill, 60) && text(body.mode, 30) &&
          typeof body.start === 'string' && bookingTime.test(body.start))
        await call('CALL request_booking(?,?,?,?,?,?)', [randomUUID(), user.id, body.teacherId, body.skill, body.mode, mysqlTime(body.start)])
      } else if (!isGet && path === '/api/bookings/change') {
        requireInput(typeof body.id === 'string' && uuid.test(body.id) &&
          ['confirm','complete','cancel','reschedule'].includes(body.action) &&
          (body.action !== 'reschedule' || (typeof body.start === 'string' && bookingTime.test(body.start))))
        await call('CALL change_booking(?,?,?,?,@new_status)', [user.id, body.id, body.action, body.action === 'reschedule' ? mysqlTime(body.start) : null])
      } else if (!isGet && path === '/api/reviews') {
        requireInput(typeof body.id === 'string' && uuid.test(body.id) && Number.isInteger(body.rating) &&
          body.rating >= 1 && body.rating <= 5 && text(body.comment, 2000) && body.comment.trim())
        await call('CALL submit_review(?,?,?,?)', [user.id, body.id, body.rating, body.comment])
      } else throw failure(404, 'Not found.')
      send(200, await workspace(db, user.id))
    } catch (error) {
      // Map application and MySQL error codes to appropriate HTTP status responses.
      if (error.status) return send(error.status, error.message)
      if (error.sqlState === '45001') return send(404, error.message)
      if (error.errno === 1062) return send(409, error.message)
      if (error.sqlState === '45000') return send(400, error.message)
      if ([1048,1264,1292,1406,1452,3819].includes(error.errno)) return send(400, 'The request violates a database rule. Check the selected fields.')
      if ([1205,1213].includes(error.errno)) return send(409, 'The booking changed concurrently. Please try again.')
      console.error(error)
      send(500, 'Database request failed.')
    }
  })
}
