import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { groupSkills } from '../src/services/dbApi.js'

const anna = '00000000-0000-4000-8000-000000000001'
const ben = '00000000-0000-4000-8000-000000000002'

function profile(name, rollNo) {
  return JSON.stringify({ name, roll_no: rollNo, campus: 'punjab', department: 'Computer Science', skills_to_teach: ['React'] })
}

test('groups teaching and learning skills into their own lists', () => {
  assert.deepEqual(groupSkills([
    { kind: 'teaches', skills: { name: 'React' } },
    { kind: 'learning', skills: { name: 'Python' } },
  ]), { teaches: ['React'], learning: ['Python'] })
})

test('PostgreSQL migration validates signup, protects private fields and scopes skill mutations', async (t) => {
  const db = await PGlite.create()
  t.after(() => db.close())
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb, email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;`)
  await db.exec(await readFile(new URL('../supabase/migrations/001_tradecraft.sql', import.meta.url), 'utf8'))
  await db.query('insert into auth.users values ($1, $2::jsonb, null), ($3, $4::jsonb, now())',
    [anna, profile('Anna Test', '1234567890'), ben, profile('Ben Test', '0987654321')])
  await assert.rejects(db.query('insert into auth.users values (gen_random_uuid(), $1::jsonb, now())', [profile('Duplicate', '0987654321')]), /duplicate key/)
  await assert.rejects(db.query("insert into auth.users values (gen_random_uuid(), '{}'::jsonb, null)"), /Choose one to five/)

  await db.exec('set role anon')
  assert.deepEqual((await db.query('select name from public.profiles order by name')).rows, [{ name: 'Ben Test' }])
  assert.deepEqual((await db.query('select student_id from public.student_skills')).rows, [{ student_id: ben }])
  await assert.rejects(db.query('select roll_no from public.profiles'), /permission denied/)
  await assert.rejects(db.query("select public.tradecraft_save_skill('Python', 'learning', true)"), /permission denied/)

  await db.exec('reset role')
  await db.query('update auth.users set email_confirmed_at = now() where id = $1', [anna])
  await db.exec('set role authenticated')
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [anna])
  await db.query("select public.tradecraft_save_skill('Python', 'learning', true)")
  await db.query("select public.tradecraft_save_skill('python', 'learning', true)")
  assert.deepEqual((await db.query("select student_id, kind from public.student_skills where skill_id = 'python'")).rows,
    [{ student_id: anna, kind: 'learning' }])
  await assert.rejects(db.query('delete from public.student_skills where student_id = $1', [ben]), /permission denied/)
  await db.query("select public.tradecraft_save_skill('React', 'teaches', false)")
  assert.deepEqual((await db.query("select student_id from public.student_skills where skill_id = 'react'")).rows, [{ student_id: ben }])
  await assert.rejects(db.query("select public.tradecraft_save_skill('Python', 'admin', true)"), /Invalid skill/)
})
