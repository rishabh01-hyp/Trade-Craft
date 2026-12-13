import { lazy, Suspense, useState } from 'react'
import { useFetchData } from './hooks/useFetchData'
import { dbApi } from './services/dbApi'
import ErrorState from './components/ErrorState'
import Loading from './components/Loading'
import PageBoundary from './components/PageBoundary'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import WorkspaceProvider from './components/WorkspaceProvider'
import { AppLayout } from './layouts/AppLayout'
import { ToastProvider } from './components/Toasts'
import { useLocalStorage } from './hooks/useLocalStorage'
import { campuses, getCampusById } from './data/mockData'
import Home from './Pages/Home'
import Search from './Pages/Search'
import Categories from './Pages/Categories'
import CategoryDetail from './Pages/CategoryDetail'
import SkillPage from './Pages/SkillPage'
import StudentProfile from './Pages/StudentProfile'
import Students from './Pages/Students'
import Login from './Pages/Login'
import NotFound from './Pages/NotFound'

const Community = lazy(() => import('./Pages/Community'))
const GitHubProfiles = lazy(() => import('./Pages/GitHubProfiles'))
const BookingRequest = lazy(() => import('./Pages/BookingRequest'))
const MySkills = lazy(() => import('./Pages/MySkills'))
const Bookings = lazy(() => import('./Pages/Bookings'))
const Register = lazy(() => import('./Pages/Register'))
const ReviewsPage = lazy(() => import('./Pages/ReviewsPage'))

function RouteContent({ children }) {
  const { pathname } = useLocation()
  return (
    <PageBoundary key={pathname}>
      <Suspense fallback={<Loading full label="Loading page…" />}>{children}</Suspense>
    </PageBoundary>
  )
}

function ProtectedRoute({ user, children }) {
  const location = useLocation()
  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />
  }
  return children
}

function App() {
  const [campusId, setCampusId] = useLocalStorage('tradecraft_campus', campuses[0].id)
  const { data, loading, error, retry } = useFetchData(() => dbApi('session'), [])
  const [session, setUser] = useState(undefined)
  const [logoutError, setLogoutError] = useState('')
  const user = session === undefined ? data : session
  if (loading) return <Loading full label="Loading TradeCraft…" />
  if (error) return <ErrorState message={error.message} onRetry={retry} />

  async function logout() {
    try {
      await dbApi('logout', {})
      setLogoutError('')
      setUser(null)
    } catch (error) { setLogoutError(error.message) }
  }

  const campus = getCampusById(campusId)

  return (
    <BrowserRouter>
      <ToastProvider>
        <WorkspaceProvider key={user?.rollNo || 'guest'} user={user}>
        <AppLayout
          campus={campus}
          onCampusChange={setCampusId}
          user={user}
          onLogout={logout}
        >
          {logoutError && <p role="alert">{logoutError}</p>}
          <RouteContent>
          <Routes>
            <Route path="/" element={<Home campus={campus} user={user} />} />
            <Route path="/search" element={<Search campus={campus} />} />
            <Route path="/students" element={<Students key={campus.id} campus={campus} />} />
            <Route path="/community" element={<Community />} />
            <Route path="/github-profiles" element={<GitHubProfiles />} />
            <Route path="/categories" element={<Categories />} />
            <Route path="/categories/:categoryId" element={<CategoryDetail />} />
            <Route path="/skill/:skillName" element={<SkillPage campus={campus} />} />
            <Route path="/student/:studentId" element={<StudentProfile />} />
            <Route path="/book/:studentId" element={<ProtectedRoute user={user}><BookingRequest /></ProtectedRoute>} />
            <Route path="/reviews" element={<ProtectedRoute user={user}><ReviewsPage /></ProtectedRoute>} />
            <Route path="/login" element={<Login onLogin={setUser} />} />
            <Route path="/register" element={<Register onLogin={setUser} />} />
            <Route
              path="/my-skills"
              element={
                <ProtectedRoute user={user}>
                  <MySkills />
                </ProtectedRoute>
              }
            />
            <Route
              path="/bookings"
              element={
                <ProtectedRoute user={user}>
                  <Bookings />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<NotFound />} />
          </Routes>
          </RouteContent>
        </AppLayout>
        </WorkspaceProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}

export default App
