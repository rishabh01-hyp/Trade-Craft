import { checkPassword, hashPassword } from './database.mjs'

const accounts = [
  { rollNo: '2510990316', studentId: 'rishabh', email: 'demo@tradecraft.example' },
  { rollNo: '2510990029', studentId: 'nishant', email: 'nishant@tradecraft.example' },
]

export async function provisionClassroomAccounts(db, passwords) {
  if (passwords.length !== accounts.length || passwords.some((password) => !password || password.length < 8 || password.length > 128)) {
    throw new Error('Set TRADECRAFT_RISHABH_PASSWORD and TRADECRAFT_NISHANT_PASSWORD to passwords of 8 to 128 characters.')
  }
  const hashes = await Promise.all(passwords.map((password) => hashPassword(password)))
  await db.transaction(async (tx) => {
    for (const [i, { rollNo, studentId, email }] of accounts.entries()) {
      const { rows } = await tx.query(`SELECT roll_no, student_id, password_hash FROM accounts
        WHERE roll_no=? OR student_id=? FOR UPDATE`, [rollNo, studentId])
      if (rows.some((row) => row.roll_no !== rollNo || row.student_id !== studentId)) {
        throw new Error(`Roll number ${rollNo} or profile ${studentId} is already linked to another account.`)
      }
      if (!rows.length) {
        await tx.query('INSERT INTO accounts (roll_no, student_id, email, password_hash) VALUES (?,?,?,?)',
          [rollNo, studentId, email, hashes[i]])
      } else if (!await checkPassword(passwords[i], rows[0].password_hash)) {
        await tx.query('UPDATE accounts SET password_hash=? WHERE roll_no=?', [hashes[i], rollNo])
        await tx.query('DELETE FROM login_sessions WHERE roll_no=?', [rollNo])
      }
    }
  })
}
