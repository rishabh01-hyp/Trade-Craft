import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import ErrorState from './ErrorState'
import Loading from './Loading'
import { ReviewList } from './ReviewList'
import { useToast } from './toastContext'
import { useFetchData } from '../hooks/useFetchData'
import { averageRating, fetchReviews, submitReview } from '../services/reviews'
import '../styles/ReviewsPage.css'

export default function ProfileReviews({ student, user }) {
  const location = useLocation()
  const toast = useToast()
  const { data, loading, error, retry } = useFetchData(() => fetchReviews(student.id), [student.id, user?.id])
  const [rating, setRating] = useState('5')
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [submitError, setSubmitError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setSubmitError('')
    setBusy(true)
    try {
      await submitReview(student.id, Number(rating), comment)
      setComment('')
      toast.success('Review submitted.')
      retry()
    } catch (error) { setSubmitError(error.message) }
    finally { setBusy(false) }
  }

  if (loading) return <Loading label="Loading reviews…" />
  if (error) return <ErrorState message={error.message} onRetry={retry} />
  const alreadyReviewed = user && data.some((review) => review.reviewer_id === user.id)

  return (
    <div className="profile-section reviews-page">
      <p>{averageRating(data)}</p>
      <ReviewList title={student.isDemo ? 'Sample reviews' : 'Reviews'} reviews={data} />
      {student.isDemo ? <p>Demo reviews are examples and cannot be changed.</p> : !user ? (
        <p><Link to="/login" state={{ from: location.pathname + location.search }}>Log in</Link> to leave a review.</p>
      ) : user.id === student.id ? null : alreadyReviewed ? (
        <p>You’ve already reviewed this student.</p>
      ) : (
        <section className="reviews-section">
          <h2 className="section-title">Leave a review</h2>
          <form className="booking-form" onSubmit={submit}>
            <label className="form-label" htmlFor="review-rating">Rating</label>
            <select id="review-rating" className="form-select" value={rating} onChange={(event) => setRating(event.target.value)}>
              {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n}/5</option>)}
            </select>
            <label className="form-label" htmlFor="review-comment">Public feedback</label>
            <textarea id="review-comment" className="form-input" value={comment} onChange={(event) => setComment(event.target.value)} required maxLength={2000} />
            {submitError && <p className="form-error" role="alert">{submitError}</p>}
            <button className="btn btn-primary" disabled={busy || !comment.trim()}>Submit review</button>
          </form>
        </section>
      )}
    </div>
  )
}
