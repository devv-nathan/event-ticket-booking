import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ShowbyteMark, Spinner } from '../components/Icons'
import { useAuth } from '../context/AuthContext'

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await register(name, email, password)
      navigate('/login', {
        replace: true,
        state: { successMessage: 'Account created successfully! Please sign in.' },
      })
    } catch (err) {
      setError(err.message || 'Registration failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="app-shell flex items-center justify-center px-4 py-12">
      <section className="surface-panel w-full max-w-md rounded-2xl p-8 shadow-sm">
        <header className="mb-6">
          <div className="mb-4 flex items-center gap-2.5">
            <span
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg"
              style={{
                backgroundColor: 'var(--color-accent)',
                color: 'var(--color-accent-ink)',
              }}
            >
              <ShowbyteMark className="h-5 w-5" />
            </span>
            <span className="text-base font-bold" style={{ color: 'var(--color-ink)' }}>
              Showbyte
            </span>
          </div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--color-ink)' }}>
            Create your account
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--color-ink-2)' }}>
            Sign up to discover concerts, conferences, sports, and theatre shows.
          </p>
        </header>

        {error && (
          <div role="alert" className="alert-error mb-4">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="register-name" className="field-label">
              Full name
            </label>
            <input
              id="register-name"
              type="text"
              required
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Alice Sharma"
              className="field-input mt-1"
            />
          </div>

          <div>
            <label htmlFor="register-email" className="field-label">
              Email address
            </label>
            <input
              id="register-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alice@example.com"
              className="field-input mt-1"
            />
          </div>

          <div>
            <label htmlFor="register-password" className="field-label">
              Password
            </label>
            <input
              id="register-password"
              type="password"
              required
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="field-input mt-1"
            />
            <p className="mt-1 text-xs" style={{ color: 'var(--color-ink-2)' }}>
              Must be between 8 and 72 characters.
            </p>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold"
          >
            {submitting && <Spinner className="h-4 w-4" />}
            <span>{submitting ? 'Creating account...' : 'Create account'}</span>
          </button>
        </form>

        <footer className="mt-6 text-center text-sm" style={{ color: 'var(--color-ink-2)' }}>
          Already registered?{' '}
          <Link to="/login" className="font-semibold underline" style={{ color: 'var(--color-accent)' }}>
            Sign in
          </Link>
        </footer>
      </section>
    </main>
  )
}
