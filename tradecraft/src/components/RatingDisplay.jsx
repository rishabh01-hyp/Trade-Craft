function ratingText(rating, isDemo) {
  if (!rating) return 'Not rated'
  return `${rating.toFixed(1)}${isDemo ? ' (demo)' : ''}`
}

export default function RatingDisplay({ teachingRating, learningRating, isDemoTeachingRating, isDemoLearningRating }) {
  return (
    <div className="ratings">
      <span className="rating-item">
        <span className="rating-label">Teaching</span>
        <span className="rating-value">
          <span className="rating-star" aria-hidden="true">★</span> {ratingText(teachingRating, isDemoTeachingRating)}
        </span>
      </span>
      <span className="rating-item">
        <span className="rating-label">Learning</span>
        <span className="rating-value">
          <span className="rating-star" aria-hidden="true">★</span> {ratingText(learningRating, isDemoLearningRating)}
        </span>
      </span>
    </div>
  )
}
