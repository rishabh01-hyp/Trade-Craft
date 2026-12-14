import ErrorState from '../components/ErrorState'
import { Link, useParams } from 'react-router-dom'
import RatingDisplay from '../components/RatingDisplay'
import Loading from '../components/Loading'
import {useFetchData } from '../hooks/useFetchData'
import { getCampusById } from '../data/mockData'
import { fetchStudent } from '../services/dbApi'

export default function StudentProfile() {
  const { studentId } = useParams()
  const { data: student, loading, error, retry } = useFetchData(() => fetchStudent(studentId), [studentId])

  if (error) return <div className="page-content"><ErrorState message={error.message} onRetry={retry} /></div>

  if (loading) {
    return (
      <div className="page-content">
        <Loading full label="Loading profile..." />
      </div>
    )
  }

  if (!student) {
    return (
      <div className="page-content">
        <p className="empty-state">Student not found.</p>
        <Link to="/search" className="btn-ghost">
          &larr; Back to search
        </Link>
      </div>
    )
  }

  const initials = student.name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')

  const campus=getCampusById(student.campus)

  return (
    <div className="page-content">
      <div className="profile-header">
        <div className="profile-id">
          <div className="profile-avatar">{initials}</div>
          <div>
            <h1>{student.name}</h1>
            <RatingDisplay
              teachingRating={student.teachingRating}
              learningRating={student.learningRating}
              isDemoTeachingRating={student.isDemoTeachingRating}
              isDemoLearningRating={student.isDemoLearningRating}
            />
            <p className="profile-details">
              {[student.department, student.year, campus.name].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>
        <p className="profile-bio">{student.bio}</p>
      </div>

      <div className="profile-section">
        <h3>Teaches</h3>
        <div className="tag-list">
          {student.teaches.map((skill) => (
            <Link key={skill} to={`/skill/${encodeURIComponent(skill)}`} className="tag">
              {skill}
            </Link>
          ))}
        </div>
        <p className="session-count">{student.tier} mentor · {student.teachingSessions} completed teaching sessions · {student.reviewCount} reviews</p>
      </div>

      <div className="profile-section">
        <h3>Learning</h3>
        <div className="tag-list">
          {student.learning.map((skill) => (
            <span key={skill} className="tag">
              {skill}
            </span>
          ))}
        </div>
        <p className="session-count">{student.learningSessions} learning sessions</p>
      </div>

      <div className="profile-section">
        <h3>Teaching modes</h3>
        <div className="tag-list">
          {student.teachingModes.map((mode) => (
            <span key={mode} className="tag">
              {mode}
            </span>
          ))}
        </div>
      </div>

      <div className="profile-section">
        <h3>Availability</h3>
        <ul className="availability-list">
          {student.availability.map((slot) => (
            <li key={slot}>{slot}</li>
          ))}
        </ul>
      </div>

      <Link to={`/book/${student.id}`} className="btn btn-primary profile-cta">
        Request session
      </Link>
    </div>
  )
}
