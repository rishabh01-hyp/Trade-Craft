import { useState } from 'react'
import { dbApi } from '../services/dbApi'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import TextField from '../components/ui/TextField'
import SelectField from '../components/ui/SelectField'
import TextAreaField from '../components/ui/TextAreaField'
import { useToast } from '../components/toastContext'
import { campuses, departments } from '../data/mockData'

const initialValues = {
  fullName: '',
  rollNo: '',
  email: '',
  password: '',
  campus: '',
  department: '',
  bio: '',
  skillsToTeach: '',
}

const initialErrors = Object.fromEntries(Object.keys(initialValues).map((key) => [key, '']))

// --- Validation strategies -------------------------------------------------
// Each rule returns an error message or an empty string when valid.
const validators = {
  fullName(value) {
    if (!value.trim()) return 'Full name is required.'
    if (value.trim().length < 3 || value.trim().length > 100) return 'Use 3 to 100 characters.'
    if (!/^[\p{L}\s.'-]+$/u.test(value.trim())) return 'Use letters, spaces, apostrophes or hyphens.'
    return ''
  },
  rollNo(value) {
    if (!value.trim()) return 'Roll number is required.'
    if (!/^\d{10}$/.test(value.trim())) return 'Roll number must be exactly 10 digits.'
    return ''
  },
  email(value) {
    if (!value.trim()) return 'Email is required.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim())) return 'Enter a valid email address.'
    return ''
  },
  password(value) {
    return value.length >= 8 && value.length <= 128 ? '' : 'Use 8 to 128 characters.'
  },
  campus(value) {
    if (!campuses.some((campus) => campus.id === value)) return 'Select your campus.'
    return ''
  },
  department(value) {
    if (!departments.includes(value)) return 'Select your department.'
    return ''
  },
  bio(value) {
    if (value.trim().length > 1000) return 'Use no more than 1,000 characters.'
    if (value.trim().length > 0 && value.trim().length < 20) {
      return 'Bio should be at least 20 characters or left empty.'
    }
    return ''
  },
  skillsToTeach(value) {
    const skills = value
      .split(',')
      .map((skill) => skill.trim())
      .filter(Boolean)
    if (skills.length === 0) return 'Add at least one skill you can teach.'
    if (new Set(skills.map((skill) => skill.toLowerCase())).size !== skills.length) return 'Remove duplicate skills.'
    if (skills.length > 5) return 'You can add up to 5 skills.'
    if (skills.some((skill) => skill.length < 2 || skill.length > 60)) return 'Each skill must be 2 to 60 characters.'
    return ''
  },
}

function validateField(name, value, allValues) {
  return validators[name](value, allValues)
}

function validateAll(values) {
  const errors = {}
  Object.keys(validators).forEach((name) => {
    errors[name] = validateField(name, values[name], values)
  })
  return errors
}

export default function Register({ onLogin }) {
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState(initialErrors)
  const [touched, setTouched] = useState({})
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()

  function handleChange(name) {
    return (value) => {
      setValues((current) => ({ ...current, [name]: value }))
      // Re-validate live once the field has been touched.
      if (touched[name]) {
        setErrors((current) => ({
          ...current,
          [name]: validateField(name, value, { ...values, [name]: value }),
        }))
      }
    }
  }

  function handleBlur(name) {
    return () => {
      setTouched((current) => ({ ...current, [name]: true }))
      setErrors((current) => ({
        ...current,
        [name]: validateField(name, values[name], values),
      }))
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()

    const nextErrors = validateAll(values)
    setErrors(nextErrors)
    setTouched(Object.fromEntries(Object.keys(values).map((key) => [key, true])))

    const hasErrors = Object.values(nextErrors).some(Boolean)
    if (hasErrors) {
      toast.error('Please fix the highlighted fields and try again.')
      return
    }

    const profile = {
      password: values.password,
      fullName: values.fullName.trim(),
      rollNo: values.rollNo.trim(),
      email: values.email.trim(),
      campus: values.campus,
      department: values.department,
      bio: values.bio.trim(),
      skillsToTeach: values.skillsToTeach
        .split(',')
        .map((skill) => skill.trim())
        .filter(Boolean),
    }
    setBusy(true)
    try {
      const account = await dbApi('register', profile)
      if (!account) {
        navigate('/login', { replace: true, state: { from: location.state?.from, confirmationPending: true } })
        return
      }
      onLogin(account)
      toast.success(`Welcome to TradeCraft, ${account.name}!`)
      navigate(location.state?.from || '/my-skills', { replace: true })
    } catch (error) { toast.error(error.message) }
    finally { setBusy(false) }
  }

  return (
    <div className="login-screen">
      <form className="login-box register-box" onSubmit={handleSubmit} noValidate>
        <div className="login-box-brand">
          <span>TradeCraft</span>
          <span className="login-brand-cursor">▊</span>
        </div>

        <h1 className="login-title">Create an account</h1>
        <p className="login-subtitle">
          Create a profile and share your teaching and learning skills. Your name, campus, department, bio, and skill lists appear in the public directory. Your email and roll number do not.
        </p>

        <TextField
          label="Full name"
          id="fullName"
          value={values.fullName}
          onChange={handleChange('fullName')}
          onBlur={handleBlur('fullName')}
          error={errors.fullName}
          placeholder="e.g. Rishabh"
          autoComplete="name"
        />

        <TextField
          label="Roll number"
          id="rollNo"
          value={values.rollNo}
          onChange={handleChange('rollNo')}
          onBlur={handleBlur('rollNo')}
          error={errors.rollNo}
          hint="10-digit college roll number"
          autoComplete="username"
        />

        <TextField
          label="Email"
          id="email"
          type="email"
          value={values.email}
          onChange={handleChange('email')}
          onBlur={handleBlur('email')}
          error={errors.email}
          placeholder="you@chitkara.edu.in"
          autoComplete="email"
        />

        <TextField id="password" label="Password" type="password" value={values.password}
          onChange={handleChange('password')} onBlur={handleBlur('password')} error={errors.password}
          required autoComplete="new-password" />
        <SelectField
          label="Campus"
          id="campus"
          value={values.campus}
          onChange={handleChange('campus')}
          onBlur={handleBlur('campus')}
          options={campuses.map((campus) => ({ value: campus.id, label: campus.name }))}
          error={errors.campus}
          placeholder="Select your campus"
        />

        <SelectField
          label="Department"
          id="department"
          value={values.department}
          onChange={handleChange('department')}
          onBlur={handleBlur('department')}
          options={departments}
          error={errors.department}
          placeholder="Select your department"
        />

        <TextAreaField
          label="About you"
          id="bio"
          value={values.bio}
          onChange={handleChange('bio')}
          onBlur={handleBlur('bio')}
          error={errors.bio}
          rows={3}
          maxLength={200}
          placeholder="A short introduction for your profile..."
        />

        <TextField
          label="Skills you can teach"
          id="skillsToTeach"
          value={values.skillsToTeach}
          onChange={handleChange('skillsToTeach')}
          onBlur={handleBlur('skillsToTeach')}
          error={errors.skillsToTeach}
          hint="Comma separated, up to 5 (e.g. React, Guitar, Public Speaking)"
          placeholder="React, Guitar, Public Speaking"
        />

        <button type="submit" disabled={busy} className="btn btn-primary login-submit">
          Create account
        </button>

        <p className="login-switch">
          Already registered?{' '}
          <Link to="/login" className="btn-ghost">
            Log in
          </Link>
        </p>
      </form>
    </div>
  )
}