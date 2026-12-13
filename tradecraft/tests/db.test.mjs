import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID, randomBytes } from 'node:crypto'
import mysql from 'mysql2/promise'
import { databaseConfig, openDatabase } from '../server/database.mjs'
import { createApi } from '../server/api.mjs'

const student = {
  rollNo: '4987654321', fullName: 'Jane Doe', email: '  Jane@Example.com  ', password: 'ClassroomFixture19',
  campus: 'Punjab', department: 'Computer Science', bio: '', skillsToTeach: ['React', 'CSS'],
}
const demo = { rollNo: '2510990316', password: 'TradeCraftDemo!26' }
const row = async (db, sql, params) => (await db.query(sql, params)).rows[0]

await test('TradeCraft live MySQL and HTTP verification', async (t) => {
  const base = databaseConfig()
  const database = `tradecraft_test_${randomBytes(6).toString('hex')}`
  const user = process.env.TRADECRAFT_MYSQL_TEST_USER || base.user
  const password = process.env.TRADECRAFT_MYSQL_TEST_PASSWORD ?? base.password
  const config = { ...base, database, user, password }
  const admin = await mysql.createConnection({ ...config, database: undefined })
  let db, server, created
  t.after(async () => {
    try {
      if (server?.listening) await new Promise((resolve) => server.close(resolve))
      if (db) await db.close()
      if (created) await admin.query(`DROP DATABASE \`${database}\``)
    } finally { await admin.end() }
  })
  const [[{ version }]] = await admin.query('SELECT VERSION() AS version')
  t.diagnostic(`Server: MySQL ${version}`)
  await admin.query(`CREATE DATABASE \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs`)
  created = true
  db = await openDatabase(config)
  server = createApi(db)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  async function req(path, body, cookie) {
    const headers = {}
    if (cookie) headers.Cookie = cookie
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    const r = await fetch(`http://127.0.0.1:${server.address().port}/api/${path}`, {
      method: body === undefined ? 'GET' : 'POST', headers, body: JSON.stringify(body),
    })
    return { status: r.status, data: await r.json(), cookie: r.headers.get('set-cookie')?.split(';')[0] }
  }
  let jane, janeId, mentor, booking
  await t.test('UC-1: registration validates and rolls back; login uses a DB session', async () => {
    assert.equal((await req('workspace')).status, 401)
    assert.equal((await req('login', { ...demo, password: 'wrong' })).status, 401)
    assert.equal((await req('register', { ...student, email: 'bad-email' })).status, 400)
    assert.equal((await row(db, 'SELECT COUNT(*) AS n FROM students WHERE name=?', [student.fullName])).n, 0)
    const registration = await req('register', student)
    assert.equal(registration.status, 200, JSON.stringify(registration.data))
    jane = registration.cookie
    janeId = registration.data.id
    assert.ok(!janeId.includes(student.rollNo))
    assert.equal((await req('session', undefined, jane)).data.rollNo, student.rollNo)
    const account = await row(db, 'SELECT email, password_hash FROM accounts WHERE roll_no=?', [student.rollNo])
    assert.equal(account.email, 'jane@example.com')
    assert.notEqual(account.password_hash, student.password)
    const alternate = '4987654322'
    assert.equal((await req('register', { ...student, rollNo: alternate })).status, 409)
    assert.equal((await row(db, 'SELECT COUNT(*) AS n FROM students WHERE name=?', [student.fullName])).n, 1)
    mentor = (await req('login', demo)).cookie
    assert.ok(mentor)
  })
  await t.test('UC-2: skill junction updates are canonical and reflected in directory', async () => {
    for (const name of ['SQL', 'sql']) assert.equal((await req('skills', { name, kind: 'teaches', add: true }, jane)).status, 200)
    let { data } = await req(`students/${janeId}`)
    assert.deepEqual(data.teaches.filter((name) => name === 'SQL'), ['SQL'])
    assert.equal((await req('skills', { name: 'Sql', kind: 'teaches', add: false }, jane)).status, 200)
    data = (await req(`students/${janeId}`)).data
    assert.ok(!data.teaches.includes('SQL'))
  })
  await t.test('UC-3: invalid or conflicting requests fail; booking owner controls lifecycle', async () => {
    const payload = { teacherId: 'rishabh', skill: 'React', mode: 'Google Meet', start: '2099-12-15T14:00' }
    assert.equal((await req('bookings', { ...payload, skill: 'Not offered' }, jane)).status, 400)
    assert.equal((await req('bookings', { ...payload, start: '2000-01-01T14:00' }, jane)).status, 400)
    const results = await Promise.all([req('bookings', payload, jane), req('bookings', payload, jane)])
    assert.deepEqual(results.map((x) => x.status).sort(), [200,409])
    booking = results.find((x) => x.status === 200).data.bookings.pending[0].id
    assert.equal((await req('bookings/change', { id: booking, action: 'confirm' }, mentor)).status, 404)
    assert.equal((await req('bookings/change', { id: booking, action: 'complete' }, jane)).status, 400)
    assert.equal((await req('bookings/change', { id: booking, action: 'confirm' }, jane)).data.bookings.upcoming[0].status, 'confirmed')
    const rescheduled = await req('bookings/change', { id: booking, action: 'reschedule', start: '2099-12-15T15:00' }, jane)
    assert.equal(rescheduled.data.bookings.upcoming[0].time, '15:00')
    const other = randomUUID()
    await db.transaction((tx) => tx.query("CALL request_booking(?,'aditya','rishabh','React','Google Meet','2099-12-15 15:00:00')", [other]))
    await assert.rejects(db.transaction((tx) => tx.query("CALL change_booking('aditya',?,'confirm',NULL,@status)", [other])), { errno: 1062 })
    await db.transaction((tx) => tx.query("CALL change_booking('aditya',?,'cancel',NULL,@status)", [other]))
  })
  await t.test('UC-4: completed-session review is written once and visible to both participants', async () => {
    const review = { id: booking, rating: 5, comment: 'Great React session!' }
    assert.equal((await req('reviews', review, jane)).status, 400)
    assert.equal((await req('bookings/change', { id: booking, action: 'complete' }, jane)).status, 200)
    assert.equal((await req('reviews', { ...review, rating: 6 }, jane)).status, 400)
    assert.equal((await req('reviews', review, mentor)).status, 404)
    assert.equal((await req('reviews', review, jane)).data.reviewsGiven[0].rating, 5)
    assert.equal((await req('reviews', review, jane)).status, 409)
    assert.equal((await req('workspace', undefined, mentor)).data.reviewsReceived[0].comment, review.comment)
  })
  await t.test('UC-5: audit entries record only committed changes and preserve prior slot', async () => {
    const { rows } = await db.query(`SELECT old_status, new_status, DATE_FORMAT(old_start,'%H:%i') AS old_time,
      DATE_FORMAT(new_start,'%H:%i') AS new_time FROM booking_audit WHERE booking_id=? ORDER BY id`, [booking])
    assert.deepEqual(rows.map((r) => r.new_status), ['pending','confirmed','confirmed','completed'])
    assert.equal(rows[0].old_status, null)
    assert.deepEqual([rows[2].old_time, rows[2].new_time], ['14:00','15:00'])
    t.diagnostic(JSON.stringify(rows))
  })
  await t.test('UC-6: cursor expires overdue pending requests and is safe to rerun', async () => {
    const id = randomUUID()
    await db.transaction(async (tx) => {
      await tx.query("SET SESSION time_zone = '+00:00'")
      await tx.query("CALL request_booking(?,?,'rishabh','React','Google Meet',CURRENT_TIMESTAMP + INTERVAL 1 HOUR)", [id, janeId])
      await tx.query("SET SESSION time_zone = '+14:00'")
      await tx.query('CALL expire_pending(@expired)')
      const first = await row(tx, 'SELECT @expired AS p_count')
      assert.equal(first.p_count, 1)
      await tx.query('CALL expire_pending(@expired)')
      assert.equal((await row(tx, 'SELECT @expired AS p_count')).p_count, 0)
      assert.equal((await row(tx, 'SELECT status FROM bookings WHERE id=?', [id])).status, 'expired')
      t.diagnostic(JSON.stringify(first))
    })
  })
  await t.test('UC-7: grouped joins, averages and CASE classify a mentor', async () => {
    const portfolio = await row(db, "SELECT completed_sessions, review_count, average_rating, tier FROM teacher_portfolio WHERE id='rishabh'")
    assert.deepEqual(portfolio, { completed_sessions: 1, review_count: 1, average_rating: '5.00', tier: 'Active' })
    assert.equal((await req('students/rishabh')).data.teachingRating, 5)
    t.diagnostic(JSON.stringify(portfolio))
  })
  await t.test('UC-8: inactivity cursor validates input and avoids duplicate daily flags', async () => {
    const scan = (threshold) => db.transaction(async (tx) => {
      await tx.query('CALL scan_inactive(?,@flagged)', [threshold])
      return row(tx, 'SELECT @flagged AS p_count')
    })
    await assert.rejects(scan(-1), { sqlState: '45000' })
    const first = await scan(0)
    assert.equal(first.p_count, 2)
    assert.equal((await scan(0)).p_count, 0)
    t.diagnostic(JSON.stringify(first))
  })
  await t.test('reopening the MySQL connection preserves the committed booking, review and credentials', async () => {
    assert.equal((await req('logout', {}, jane)).status, 200)
    assert.equal((await req('session', undefined, jane)).data, null)
    await db.close()
    db = await openDatabase(config)
    assert.equal((await row(db, 'SELECT status FROM bookings WHERE id=?', [booking])).status, 'completed')
    assert.equal((await row(db, 'SELECT rating FROM reviews WHERE booking_id=?', [booking])).rating, 5)
    assert.equal((await row(db, 'SELECT COUNT(*) AS n FROM accounts')).n, 2)
  })
})
