import { useState } from 'react'
import { dbApi } from '../services/dbApi'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useToast } from '../components/toastContext'

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const location = useLocation()
  const [busy, setBusy] = useState(false)

  function finishLogin(account) {
    onLogin(account)
    navigate(location.state?.from || '/my-skills', { replace: true })
  }
  const toast = useToast()

  async function handleSubmit(event) {
    event.preventDefault()
    setBusy(true)
    try {
      const account = await dbApi('login', { email, password })
      setError('')
      finishLogin(account)
      toast.success(`Welcome back, ${account.name}!`)
    } catch (error) { setError(error.message) }
    finally { setBusy(false) }
  }

  return (
    // Flexbox centers the box vertically and horizontally on the full screen
    <div className="login-screen">
      <form className="login-box" onSubmit={handleSubmit}>
        <div className="login-box-brand">
          <span>TradeCraft</span>
          <span className="login-brand-cursor">▊</span>
        </div>

        <h1 className="login-title">Log in</h1>
        <p className="login-subtitle">Sign in with your email and password.</p>
        {location.state?.confirmationPending && <p role="status">Check your email to confirm your account before signing in.</p>}

        <div className="form-group">
          <label className="form-label" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            type="email"
            className="form-input"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Enter your email"
            autoComplete="username"
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            type="password"
            className="form-input"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter your password"
            autoComplete="current-password"
            required
          />
        </div>

        {/* Only shows when the credentials do not match */}
        {error && <p className="form-error">{error}</p>}

        <button type="submit" disabled={busy} className="btn btn-primary login-submit">
          Continue
        </button>

        <p className="login-switch">
          New to TradeCraft?{' '}
          <Link to="/register" state={location.state} className="btn-ghost">
            Create an account
          </Link>
        </p>
      </form>
    </div>
  )
}