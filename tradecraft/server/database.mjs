import { readFile } from 'node:fs/promises'
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import mysql from 'mysql2/promise'
import { campuses, departments, students } from '../src/data/mockData.js'

const derive = promisify(scrypt)
export async function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return `${salt}:${(await derive(password, salt, 64)).toString('hex')}`
}
export async function checkPassword(password, hash) {
  const actual = await hashPassword(password, hash?.split(':')[0] ?? '00000000000000000000000000000000')
  return Boolean(hash && timingSafeEqual(Buffer.from(actual), Buffer.from(hash)))
}

export function databaseConfig(env = process.env) {
  const host = env.TRADECRAFT_MYSQL_HOST || '127.0.0.1'
  const loopback = ['127.0.0.1', '::1', 'localhost'].includes(host)
  return {
    host,
    ...(loopback ? { allowPublicKeyRetrieval: true } : { ssl: { rejectUnauthorized: true, verifyIdentity: true } }),
    port: Number(env.TRADECRAFT_MYSQL_PORT || 3306),
    user: env.TRADECRAFT_MYSQL_USER || 'tradecraft',
    password: env.TRADECRAFT_MYSQL_PASSWORD || '',
    database: env.TRADECRAFT_MYSQL_DATABASE || 'tradecraft',
    charset: 'utf8mb4_0900_as_cs', dateStrings: true,
  }
}

const api = (client) => ({
  async query(sql, params = []) {
    const [rows] = await client.execute(sql, params)
    return { rows }
  },
})

async function transaction(conn, fn) {
  await conn.beginTransaction()
  try {
    const value = await fn(api(conn))
    await conn.commit()
    return value
  } catch (error) {
    await conn.rollback()
    throw error
  }
}

export async function openDatabase(config = databaseConfig()) {
  const pool = mysql.createPool({ ...config, connectionLimit: 8 })
  async function connect(fn) {
    const conn = await pool.getConnection()
    try {
      await conn.query("SET SESSION time_zone = '+05:30'")
      return await fn(conn)
    } finally { conn.release() }
  }
  try {
    await connect(async (conn) => {
      const lock = `tc-migrate-${config.database}`.slice(0, 64)
      const [[result]] = await conn.execute('SELECT GET_LOCK(?, 30) AS acquired', [lock])
      if (result.acquired !== 1) throw new Error('Could not acquire MySQL migration lock.')
      try {
        await conn.query('CREATE TABLE IF NOT EXISTS schema_migrations (version INT PRIMARY KEY) ENGINE=InnoDB')
        const { rows } = await api(conn).query('SELECT version FROM schema_migrations')
        const versions = new Set(rows.map(({ version }) => version))
        if (!versions.has(1)) {
          const schema = await readFile(new URL('../db/001-schema.sql', import.meta.url), 'utf8')
          for (const sql of schema.split(/;\r?\n/).map((s) => s.trim()).filter(Boolean)) await conn.query(sql)
          const workflows = await readFile(new URL('../db/002-workflows.sql', import.meta.url), 'utf8')
          for (const sql of workflows.replace(/^DELIMITER .*$/gm, '').split('$$').map((s) => s.trim()).filter(Boolean)) {
            await conn.query(sql)
          }
          await transaction(conn, async (tx) => {
            for (const campus of campuses) await tx.query('INSERT INTO campuses VALUES (?,?)', [campus.id, campus.name])
            for (const department of departments) await tx.query('INSERT INTO departments VALUES (?)', [department])
            for (const s of students) {
              await tx.query('INSERT INTO students(id,name,campus,department,bio,study_year) VALUES (?,?,?,?,?,?)',
                [s.id,s.name,s.campus,s.department,s.bio,s.year])
              for (const kind of ['teaches','learning']) {
                for (const skill of s[kind]) await tx.query('CALL save_skill(?,?,?,TRUE)', [s.id,skill,kind])
              }
              for (const mode of s.teachingModes) await tx.query('INSERT INTO teaching_modes VALUES (?,?)', [s.id,mode])
              for (const label of s.availability) await tx.query('INSERT INTO availability_labels VALUES (?,?)', [s.id,label])
            }
            await tx.query('INSERT INTO schema_migrations VALUES (1)')
          })
        }
        if (!versions.has(2)) {
          const schema = await readFile(new URL('../db/004-demo-ratings.sql', import.meta.url), 'utf8')
          await conn.query(schema)
          await transaction(conn, async (tx) => {
            for (const { id, teachingRating, learningRating } of students) {
              await tx.query(`INSERT INTO demo_ratings(student_id, teaching_rating, learning_rating)
                SELECT s.id, ?, ? FROM students s LEFT JOIN demo_ratings d ON d.student_id=s.id
                WHERE s.id=? AND d.student_id IS NULL`, [teachingRating, learningRating, id])
            }
            await tx.query('INSERT INTO schema_migrations VALUES (2)')
          })
        }
      } finally { await conn.execute('SELECT RELEASE_LOCK(?)', [lock]) }
    })
  } catch (error) {
    await pool.end()
    throw error
  }
  return {
    query: (sql, params) => connect((conn) => api(conn).query(sql, params)),
    transaction: (fn) => connect((conn) => transaction(conn, fn)),
    close: () => pool.end(),
  }
}

export const directorySql = `SELECT s.id, s.name, s.campus, s.department, s.bio, s.study_year AS year,
  CAST(COALESCE(p.average_rating,d.teaching_rating,0) AS DOUBLE) AS teachingRating,
  (p.average_rating IS NULL AND d.student_id IS NOT NULL) AS isDemoTeachingRating,
  p.completed_sessions AS teachingSessions,
  (SELECT COUNT(*) FROM bookings WHERE learner_id = s.id AND status = 'completed') AS learningSessions,
  CAST(COALESCE(d.learning_rating,0) AS DOUBLE) AS learningRating,
  (d.student_id IS NOT NULL) AS isDemoLearningRating, p.tier, p.review_count AS reviewCount,
  (SELECT JSON_ARRAYAGG(k.name) FROM student_skills sk JOIN skills k ON k.id=sk.skill_id WHERE sk.student_id=s.id AND sk.kind='teaches') AS teaches,
  (SELECT JSON_ARRAYAGG(k.name) FROM student_skills sk JOIN skills k ON k.id=sk.skill_id WHERE sk.student_id=s.id AND sk.kind='learning') AS learning,
  (SELECT JSON_ARRAYAGG(mode) FROM teaching_modes WHERE student_id=s.id) AS teachingModes,
  (SELECT JSON_ARRAYAGG(label) FROM availability_labels WHERE student_id=s.id) AS availability
  FROM students s JOIN teacher_portfolio p ON p.id=s.id LEFT JOIN demo_ratings d ON d.student_id=s.id`

export function formatStudent(s) {
  if (!s) return null
  for (const key of ['teaches','learning','teachingModes','availability']) {
    s[key] = (s[key] || []).sort((a,b) => a.localeCompare(b))
  }
  return s
}

export async function workspace(db, id) {
  return db.transaction(async (tx) => {
    const bookings = { pending: [], upcoming: [], completed: [] }
    const { rows } = await tx.query(`SELECT b.id, k.name AS skill, s.name AS teacher, s.id AS teacherId, b.mode,
      DATE_FORMAT(b.starts_at,'%Y-%m-%d') AS date, DATE_FORMAT(b.starts_at,'%H:%i') AS time, b.status
      FROM bookings b JOIN students s ON s.id=b.teacher_id JOIN skills k ON k.id=b.skill_id
      WHERE b.learner_id=? AND b.status IN ('pending','confirmed','completed') ORDER BY b.created_at DESC,b.id`, [id])
    for (const row of rows) bookings[row.status === 'confirmed' ? 'upcoming' : row.status].push(row)
    const { rows: [profile] } = await tx.query(`${directorySql} WHERE s.id=?`, [id])
    const { teaches, learning } = formatStudent(profile)
    const { rows: reviews } = await tx.query(`SELECT r.booking_id AS id, r.booking_id AS sessionId, r.rating, r.comment,
      k.name AS skill, teacher.name AS teacherName, learner.name AS reviewerName, DATE_FORMAT(r.created_at,'%d %b %Y') AS date,
      b.learner_id=? AS given FROM reviews r JOIN bookings b ON b.id=r.booking_id
      JOIN students teacher ON teacher.id=b.teacher_id JOIN students learner ON learner.id=b.learner_id
      JOIN skills k ON k.id=b.skill_id WHERE b.learner_id=? OR b.teacher_id=? ORDER BY r.created_at DESC,r.booking_id`, [id,id,id])
    return { bookings, skills: { teaches, learning },
      reviewsGiven: reviews.filter((r) => r.given), reviewsReceived: reviews.filter((r) => !r.given) }
  })
}
