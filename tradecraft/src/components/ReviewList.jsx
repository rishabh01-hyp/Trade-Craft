export function ReviewList({ title, reviews, given = false }) {
  return (
    <section className="reviews-section">
      <h2 className="section-title">{title} ({reviews.length})</h2>
      {!reviews.length && <p className="reviews-empty-state">No reviews yet.</p>}
      <div className="reviews-list">
        {reviews.map((review) => (
          <article className="review-card" key={review.id}>
            <h3>{given ? `For ${review.recipient?.name}` : `From ${review.reviewer?.name}`}</h3>
            <p>{review.rating}/5{review.created_at && ` · ${new Date(review.created_at).toLocaleDateString()}`}</p>
            <p className="review-comment">{review.comment}</p>
          </article>
        ))}
      </div>
    </section>
  )
}
