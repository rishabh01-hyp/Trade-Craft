import { demoStudents } from '../data/mockData.js'
import { getSupabase } from './supabase.js'

const directoryFields = 'id,name,campus,department,bio,student_skills(kind,skills(name))'
const demoFields = 'id,name,campus,department,bio,teaches,learning'
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i

function checked({ data, error }) {
  if (error) throw new Error(error.message)
  return data
}

export function groupSkills(rows) {
  return {
    teaches: rows.filter((row) => row.kind === 'teaches').map((row) => row.skills.name).sort(),
    learning: rows.filter((row) => row.kind === 'learning').map((row) => row.skills.name).sort(),
  }
}

function asStudent({ student_skills: links, ...profile }) {
  return { ...profile, ...groupSkills(links) }
}

async function readDemoStudents(client, id) {
  const fallback = () => id ? demoStudents.find((student) => student.id === id) ?? null : [...demoStudents]
  if (!client) return fallback()
  const query = client.from('demo_students').select(demoFields)
  const result = await (id ? query.eq('id', id).maybeSingle() : query.order('id'))
  // Keep the fixtures visible on deployments that have not applied migration 003 yet.
  if (['42P01', 'PGRST205'].includes(result.error?.code)) return fallback()
  const data = checked(result)
  const asDemo = (student) => ({ ...student, isDemo: true })
  return id ? (data ? asDemo(data) : null) : data.map(asDemo)
}

async function currentUser() {
  return checked(await getSupabase().auth.getSession()).session?.user ?? null
}

async function publicAccount(user) {
  if (!user) return null
  const data = checked(await getSupabase().from('profiles').select('id,name').eq('id', user.id).single())
  return data
}

async function workspace(client) {
  const user = await currentUser()
  if (!user) throw new Error('Sign in to manage your skills.')
  const rows = checked(await client.from('student_skills').select('kind,skills(name)').eq('student_id', user.id))
  return { skills: groupSkills(rows) }
}

export async function dbApi(path, body) {
  const client = getSupabase({ optional: path === 'students' })
  switch (path) {
    case 'session': return publicAccount(await currentUser())
    case 'login': {
      const data = checked(await client.auth.signInWithPassword({ email: body.email.trim(), password: body.password }))
      return publicAccount(data.user)
    }
    case 'logout': return checked(await client.auth.signOut({ scope: 'local' }))
    case 'register': {
      const result = await client.auth.signUp({
        email: body.email,
        password: body.password,
        options: {
          emailRedirectTo: window.location.origin,
          data: {
            name: body.fullName, roll_no: body.rollNo, campus: body.campus,
            department: body.department, bio: body.bio, skills_to_teach: body.skillsToTeach,
          },
        },
      })
      if (result.error?.code === 'unexpected_failure') {
        throw new Error('Could not create the profile. Check that the roll number is unused, or contact the site owner.')
      }
      const data = checked(result)
      return data.session ? publicAccount(data.user) : null
    }
    case 'students': {
      const students = await readDemoStudents(client)
      if (!client) return students
      const size = 250
      for (let start = 0; ; start += size) {
        const rows = checked(await client.from('profiles').select(directoryFields).order('id').range(start, start + size - 1))
        students.push(...rows.map(asStudent))
        if (rows.length < size) return students
      }
    }
    case 'workspace': return workspace(client)
    case 'skills':
      checked(await client.rpc('tradecraft_save_skill', {
        skill_name: body.name, skill_kind: body.kind, add_skill: body.add,
      }))
      return workspace(client)
    default: throw new Error('This feature is not available in the hosted edition.')
  }
}

export async function fetchStudent(id) {
  if (id?.startsWith('demo-')) return readDemoStudents(getSupabase({ optional: true }), id)
  if (!uuid.test(id)) return null
  const row = checked(await getSupabase().from('profiles').select(directoryFields).eq('id', id).maybeSingle())
  return row ? asStudent(row) : null
}
