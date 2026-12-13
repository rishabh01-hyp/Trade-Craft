import { useState } from 'react'
import { useWorkspace } from '../components/workspaceContext'
import { useToast } from '../components/toastContext'
import '../styles/ReviewsPage.css'

function ReviewList({ title, reviews, received }) {
  return (
    <section className="reviews-section">
      <h2 className="section-title">{title} ({reviews.length})</h2>
      {!reviews.length && <p className="reviews-empty-state">No reviews yet.</p>}
      <div className="reviews-list">
        {reviews.map((review) => (
          <article className="review-card" key={review.id}>
            <h3>{review.skill} {received ? `from ${review.reviewerName}` : `with ${review.teacherName}`}</h3>
            <p>{review.rating}/5 · {review.date}</p>
            <p className="review-comment">{review.comment}</p>
          </article>
        ))}
      </div>
    </section>
  )
}

export default function ReviewsPage() {
  const toast = useToast()
  const { bookings, reviewsGiven, reviewsReceived, mutate } = useWorkspace()
  const [selected, setSelected] = useState('')
  const [rating, setRating] = useState('5')
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const reviewable = bookings.completed.filter((b) => !reviewsGiven.some((r) => r.sessionId === b.id))
  const average = reviewsReceived.length && reviewsReceived.reduce((sum, r) => sum + r.rating, 0) / reviewsReceived.length

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    try {
      await mutate('reviews', { id: selected, rating: Number(rating), comment })
      setSelected('')
      setRating('5')
      setComment('')
      toast.success('Review submitted.')
    } catch (error) { toast.error(error.message) }
    finally { setBusy(false) }
  }

  return (
    <div className="page-content">
      <div className="reviews-page">
        <header className="page-header reviews-header">
          <h1>Reviews &amp; Ratings</h1>
          <p>{average ? `Average received rating: ${average.toFixed(1)}/5` : 'No received ratings yet.'}</p>
        </header>
        <ReviewList title="Reviews received" reviews={reviewsReceived} received />
        <ReviewList title="Reviews you gave" reviews={reviewsGiven} />
        <section className="reviews-section">
          <h2 className="section-title">Leave a Review</h2>
          {!reviewable.length ? <p>No completed sessions awaiting feedback.</p> : (
            <form className="booking-form" onSubmit={submit}>
              <label className="form-label" htmlFor="review-session">Completed session</label>
              <select id="review-session" className="form-select" required value={selected} onChange={(e) => setSelected(e.target.value)}>
                <option value="">Choose a session</option>
                {reviewable.map((b) => <option key={b.id} value={b.id}>{b.skill} with {b.teacher} ({b.date})</option>)}
              </select>
              <label className="form-label" htmlFor="review-rating">Rating</label>
              <select id="review-rating" className="form-select" value={rating} onChange={(e) => setRating(e.target.value)}>
                {[5,4,3,2,1].map((n) => <option key={n} value={n}>{n}/5</option>)}
              </select>
              <label className="form-label" htmlFor="review-comment">Feedback</label>
              <textarea id="review-comment" className="form-input" value={comment} onChange={(e) => setComment(e.target.value)} required maxLength={2000} />
              <button className="btn btn-primary" disabled={busy}>Submit review</button>
            </form>
          )}
        </section>
      </div>
    </div>
  )
}
