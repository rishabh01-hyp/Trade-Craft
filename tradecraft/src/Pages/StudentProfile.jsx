import ErrorState from '../components/ErrorState'
import { Link, useParams } from 'react-router-dom'
import Loading from '../components/Loading'
import ProfileReviews from '../components/ProfileReviews'
import { useFetchData } from '../hooks/useFetchData'
import { getCampusById } from '../data/mockData'
import { fetchStudent } from '../services/dbApi'

export default function StudentProfile({ user }) {
  const { studentId } = useParams()
  const { data: student, loading, error, retry } = useFetchData(() => fetchStudent(studentId), [studentId])

  if (error) return <div className="page-content"><ErrorState message={error.message} onRetry={retry} /></div>
  if (loading) return <Loading full label="Loading profile…" />
  if (!student) {
    return (
      <div className="page-content">
        <p className="empty-state">Student not found.</p>
        <Link to="/students" className="btn-ghost">Back to students</Link>
      </div>
    )
  }

  const initials = student.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('')
  const campus = getCampusById(student.campus)
  return (
    <div className="page-content">
      <div className="profile-header">
        <div className="profile-id">
          <div className="profile-avatar">{initials}</div>
          <div>
            <h1>{student.name}</h1>
            <p className="profile-details">{student.department} · {campus.name}{student.isDemo && ' · Demo profile'}</p>
          </div>
        </div>
        <p className="profile-bio">{student.bio}</p>
      </div>
      <div className="profile-section">
        <h3>Teaches</h3>
        <div className="tag-list">
          {student.teaches.map((skill) => (
            <Link key={skill} to={`/skill/${encodeURIComponent(skill)}`} className="tag">{skill}</Link>
          ))}
          {!student.teaches.length && <p>No teaching skills yet.</p>}
        </div>
      </div>
      <div className="profile-section">
        <h3>Learning</h3>
        <div className="tag-list">
          {student.learning.map((skill) => <span key={skill} className="tag">{skill}</span>)}
          {!student.learning.length && <p>No learning skills yet.</p>}
        </div>
      </div>
      <ProfileReviews key={student.id} student={student} user={user} />
    </div>
  )
}
