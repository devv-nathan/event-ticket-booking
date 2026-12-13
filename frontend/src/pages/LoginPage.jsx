import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AuthMarqueeShell } from '../components/AuthMarqueeShell'
import { Spinner } from '../components/Icons'
import { useAuth } from '../context/AuthContext'
import { pressButtonFeedback } from '../utils/motion'

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const successMessage = location.state?.successMessage || ''

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await login(email, password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err.message || 'Sign in failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthMarqueeShell
      headline="Lights down. Curtain up."
      tagline="Reserve front-row seats for concerts, conferences, sports, and theatre across the city."
      stubTag="OPENING NIGHT"
      stubTitle="Live Marquee Access"
      stubDetail="Doors open nightly across Main Hall and Arena stages"
    >
      <header className="mb-6">
        <h2 className="font-display text-3xl font-bold" style={{ color: 'var(--color-ink)' }}>
          Sign in to your account
        </h2>
        <p className="mt-1.5 text-sm" style={{ color: 'var(--color-ink-2)' }}>
          Browse upcoming shows and pull up your ticket stubs.
        </p>
      </header>

      {successMessage && (
        <div role="status" className="alert-success mb-4">
          {successMessage}
        </div>
      )}

      {error && (
        <div role="alert" className="alert-error mb-4">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="field-label">
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="field-input mt-1"
          />
        </div>

        <div>
          <label htmlFor="login-password" className="field-label">
            Password
          </label>
          <input
            id="login-password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className="field-input mt-1"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          onPointerDown={(e) => pressButtonFeedback(e.currentTarget, true)}
          onPointerUp={(e) => pressButtonFeedback(e.currentTarget, false)}
          onPointerLeave={(e) => pressButtonFeedback(e.currentTarget, false)}
          className="btn-primary inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold"
        >
          {submitting && <Spinner className="h-4 w-4" />}
          <span>{submitting ? 'Signing in...' : 'Sign in'}</span>
        </button>
      </form>

      <footer className="mt-6 text-center text-sm" style={{ color: 'var(--color-ink-2)' }}>
        New here?{' '}
        <Link to="/register" className="font-semibold underline" style={{ color: 'var(--color-accent)' }}>
          Create an account
        </Link>
      </footer>
    </AuthMarqueeShell>
  )
}
