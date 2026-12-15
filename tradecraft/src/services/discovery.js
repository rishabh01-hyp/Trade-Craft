import { categories, getSkillByName, skills } from '../data/mockData.js'
import { api, matches } from './api.js'

/** Loads skill metadata and matching teachers sorted by teaching rating. */
export async function fetchSkillPage(skill, campus) {
  const { items: teachers } = await api.get('students', { params: { campus, skill, sort: 'teachingRating', order: 'desc' } })
  return { skill: getSkillByName(skill) ?? (teachers.length ? { name: skill } : null), teachers }
}

/** Queries matching students, exact-skill teachers, and catalog skills for a search term. */
export async function fetchSearchResults(query, campus) {
  const q = query.trim()
  if (!q) return { skills: [], students: [], teachers: [] }
  const { items: students } = await api.get('students', { params: { campus, q } })
  const teachers = students.filter((s) => s.teaches.some((name) => name.toLowerCase() === q.toLowerCase()))
    .sort((a,b) => b.teachingRating - a.teachingRating)
  return { students, teachers, skills: skills.filter((s) => matches(q, s.name) || matches(q, categories.find((c) => c.id === s.category)?.name)) }
}
