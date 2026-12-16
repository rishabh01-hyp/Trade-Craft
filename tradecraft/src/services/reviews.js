import { getSupabase } from './supabase.js'

const fields = 'id,reviewer_id,recipient_id,rating,comment,created_at,reviewer:profiles!reviews_reviewer_id_fkey(name),recipient:profiles!reviews_recipient_id_fkey(name)'

const demoReviews = {
  'demo-rishabh': { reviewer: 'Nishant', rating: 5, comment: 'The React examples made component state much easier to understand.' },
  'demo-nishant': { reviewer: 'Aditya', rating: 5, comment: 'Gave clear, practical feedback on my first interface design.' },
  'demo-aditya': { reviewer: 'Shirshak', rating: 4, comment: 'The Python exercises were helpful and easy to follow.' },
  'demo-shirshak': { reviewer: 'Rishabh', rating: 5, comment: 'Explained the data structure step by step and gave me a problem to practice.' },
}

export async function fetchReviews(studentId, { includeGiven = false } = {}) {
  if (Object.hasOwn(demoReviews, studentId)) {
    const { reviewer, rating, comment } = demoReviews[studentId]
    return [{ id: studentId, recipient_id: studentId, reviewer: { name: reviewer }, rating, comment }]
  }

  if (studentId.startsWith('demo-')) return []

  const client = getSupabase()
  const reviews = []
  const pageSize = 100
  for (let start = 0; ; start += pageSize) {
    const query = client.from('reviews').select(fields)
    const filtered = includeGiven
      ? query.or(`recipient_id.eq.${studentId},reviewer_id.eq.${studentId}`)
      : query.eq('recipient_id', studentId)
    const { data, error } = await filtered.order('created_at', { ascending: false }).order('id').range(start, start + pageSize - 1)
    if (error) throw new Error(error.message)
    reviews.push(...data)
    if (data.length < pageSize) return reviews
  }
}

export function averageRating(reviews) {
  return reviews.length
    ? `Average rating: ${(reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length).toFixed(1)}/5`
    : 'No ratings yet.'
}

export async function submitReview(recipientId, rating, comment) {
  const { error } = await getSupabase().from('reviews').insert(
    { recipient_id: recipientId, rating, comment: comment.trim() },
    { defaultToNull: false },
  )
  if (error?.code === '23505') throw new Error('You already reviewed this student.')
  if (error) throw new Error(error.message)
}
