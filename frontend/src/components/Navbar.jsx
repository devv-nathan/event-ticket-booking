import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { ShowbyteMark } from './Icons'

export function Navbar() {
  const { user, isAdmin, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <header
      className="sticky top-0 z-20 border-b backdrop-blur-xs"
      style={{
        backgroundColor: 'var(--color-header-bg)',
        borderColor: 'var(--color-rule)',
      }}
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight"
          style={{ color: 'var(--color-ink)' }}
        >
          <span
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
            style={{
              backgroundColor: 'var(--color-accent)',
              color: 'var(--color-accent-ink)',
            }}
          >
            <ShowbyteMark className="h-5 w-5" />
          </span>
          <span>Showbyte</span>
        </Link>

        <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-1.5">
          <NavLink
            to="/"
            end
            className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors"
            style={({ isActive }) =>
              isActive
                ? {
                    backgroundColor: 'var(--color-accent-soft)',
                    color: 'var(--color-accent)',
                    fontWeight: 600,
                  }
                : { color: 'var(--color-ink-2)' }
            }
          >
            Events
          </NavLink>
          <NavLink
            to="/bookings"
            className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors"
            style={({ isActive }) =>
              isActive
                ? {
                    backgroundColor: 'var(--color-accent-soft)',
                    color: 'var(--color-accent)',
                    fontWeight: 600,
                  }
                : { color: 'var(--color-ink-2)' }
            }
          >
            My Bookings
          </NavLink>
          {isAdmin && (
            <NavLink
              to="/admin"
              className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors"
              style={({ isActive }) =>
                isActive
                  ? {
                      backgroundColor: 'var(--color-accent-soft)',
                      color: 'var(--color-accent)',
                      fontWeight: 600,
                    }
                  : { color: 'var(--color-ink-2)' }
              }
            >
              Admin Console
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-3">
          <div className="text-right text-sm leading-tight">
            <p className="font-semibold" style={{ color: 'var(--color-ink)' }}>
              {user?.name}
            </p>
            <p className="text-xs capitalize" style={{ color: 'var(--color-ink-2)' }}>
              {user?.role}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="btn-secondary whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  )
}
