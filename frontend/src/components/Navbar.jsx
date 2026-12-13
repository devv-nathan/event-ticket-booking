import { useRef } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { pressButtonFeedback, shouldAnimate, useGSAP } from '../utils/motion'
import { ShowbyteMark } from './Icons'

export function Navbar() {
  const { user, isAdmin, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const navBarRef = useRef(null)

  useGSAP(
    () => {
      if (!shouldAnimate() || !navBarRef.current) return
      const activePill = navBarRef.current.querySelector('[aria-current="page"]')
      if (activePill) {
        activePill.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
      }
    },
    { scope: navBarRef, dependencies: [location.pathname] },
  )

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  const userInitial = user?.name?.trim()?.charAt(0)?.toUpperCase() || 'U'

  return (
    <div className="sticky top-3 z-30 mx-auto max-w-6xl px-4 sm:px-6">
      <header className="floating-nav flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-2.5 sm:px-5">
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center gap-2.5"
          style={{ color: 'var(--color-ink)' }}
        >
          <span
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
            style={{
              backgroundColor: 'var(--color-accent)',
              color: 'var(--color-accent-ink)',
            }}
          >
            <ShowbyteMark className="h-5 w-5" />
          </span>
          <span className="font-display text-2xl font-extrabold tracking-tight">Showbyte</span>
        </Link>

        <nav
          ref={navBarRef}
          aria-label="Main navigation"
          className="flex flex-wrap items-center gap-1 rounded-xl border p-1"
          style={{
            backgroundColor: 'var(--color-paper-2)',
            borderColor: 'var(--color-rule)',
          }}
        >
          <NavLink
            to="/"
            end
            className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors"
            style={({ isActive }) =>
              isActive
                ? {
                    backgroundColor: 'var(--color-accent)',
                    color: 'var(--color-accent-ink)',
                  }
                : { color: 'var(--color-ink-2)' }
            }
          >
            Events
          </NavLink>
          <NavLink
            to="/bookings"
            className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors"
            style={({ isActive }) =>
              isActive
                ? {
                    backgroundColor: 'var(--color-accent)',
                    color: 'var(--color-accent-ink)',
                  }
                : { color: 'var(--color-ink-2)' }
            }
          >
            My Bookings
          </NavLink>
          {isAdmin && (
            <NavLink
              to="/admin"
              className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors"
              style={({ isActive }) =>
                isActive
                  ? {
                      backgroundColor: 'var(--color-accent)',
                      color: 'var(--color-accent-ink)',
                    }
                  : { color: 'var(--color-ink-2)' }
              }
            >
              Admin Console
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-2.5">
          <div
            className="hidden items-center gap-2.5 rounded-xl border px-3 py-1.5 sm:inline-flex"
            style={{
              backgroundColor: 'var(--color-paper-2)',
              borderColor: 'var(--color-rule)',
            }}
          >
            <span
              aria-hidden="true"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold"
              style={{
                backgroundColor: 'var(--color-accent-soft)',
                color: 'var(--color-gold)',
              }}
            >
              {userInitial}
            </span>
            <div className="text-left text-xs leading-tight">
              <p className="font-semibold" style={{ color: 'var(--color-ink)' }}>
                {user?.name}
              </p>
              <p className="capitalize" style={{ color: 'var(--color-muted)' }}>
                {user?.role}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            onPointerDown={(e) => pressButtonFeedback(e.currentTarget, true)}
            onPointerUp={(e) => pressButtonFeedback(e.currentTarget, false)}
            onPointerLeave={(e) => pressButtonFeedback(e.currentTarget, false)}
            className="btn-secondary whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-medium"
          >
            Sign out
          </button>
        </div>
      </header>
    </div>
  )
}
