import { Link } from 'react-router-dom'
import ErrorState from '../components/ErrorState'
import Loading from '../components/Loading'
import { ReviewList } from '../components/ReviewList'
import { useFetchData } from '../hooks/useFetchData'
import { averageRating, fetchReviews } from '../services/reviews'
import '../styles/ReviewsPage.css'

export default function ReviewsPage({ user }) {
  const { data, loading, error, retry } = useFetchData(() => fetchReviews(user.id, { includeGiven: true }), [user.id])
  const received = data?.filter((review) => review.recipient_id === user.id) ?? []
  const given = data?.filter((review) => review.reviewer_id === user.id) ?? []

  return (
    <div className="page-content reviews-page">
      <header className="page-header reviews-header">
        <h1>Reviews &amp; Ratings</h1>
        {data && <p>{averageRating(received)}</p>}
        <p><Link to="/students">Browse students</Link> to leave a public review on their profile.</p>
      </header>
      {loading ? <Loading label="Loading reviews…" /> : error ? (
        <ErrorState message={error.message} onRetry={retry} />
      ) : (
        <>
          <ReviewList title="Reviews received" reviews={received} />
          <ReviewList title="Reviews you gave" reviews={given} given />
        </>
      )}
    </div>
  )
}
