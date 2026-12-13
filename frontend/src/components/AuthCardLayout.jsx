import { useRef } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Flip,
  gsap,
  shouldAnimate,
  splitHeadlineReveal,
  useGSAP,
  useMagneticPrimaryButtons,
} from '../utils/motion'
import { ShowbyteMark } from './Icons'
import { TearableTicketGraphic } from './TearableTicketGraphic'

export function AuthCardLayout() {
  const location = useLocation()
  const isRegister = location.pathname === '/register'

  const scopeRef = useRef(null)
  const headlineRef = useRef(null)
  const panelRef = useRef(null)
  const tabHighlightRef = useRef(null)
  const loginTabRef = useRef(null)
  const registerTabRef = useRef(null)
  const prevPathRef = useRef(location.pathname)

  useGSAP(
    () => {
      if (!shouldAnimate()) return undefined
      const split = splitHeadlineReveal(headlineRef.current)
      gsap.from('[data-auth-intro]', {
        y: 18,
        opacity: 0,
        duration: 0.5,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      })
      return () => split?.revert?.()
    },
    { scope: scopeRef },
  )

  useGSAP(
    () => {
      if (!shouldAnimate()) {
        prevPathRef.current = location.pathname
        return
      }

      if (prevPathRef.current !== location.pathname) {
        const highlight = tabHighlightRef.current
        const targetTab = isRegister ? registerTabRef.current : loginTabRef.current
        if (highlight && targetTab) {
          const state = Flip.getState(highlight)
          targetTab.prepend(highlight)
          Flip.from(state, { duration: 0.34, ease: 'power3.out' })
        }

        if (panelRef.current) {
          gsap.fromTo(
            panelRef.current,
            { opacity: 0, y: 12 },
            {
              opacity: 1,
              y: 0,
              duration: 0.32,
              ease: 'power2.out',
              clearProps: 'transform,opacity',
            },
          )
        }
        prevPathRef.current = location.pathname
      }
    },
    { scope: scopeRef, dependencies: [location.pathname, isRegister] },
  )

  useMagneticPrimaryButtons(scopeRef, [location.pathname])

  return (
    <main ref={scopeRef} className="app-shell px-4 sm:px-6">
      <div className="mx-auto flex min-h-[88dvh] max-w-lg flex-col justify-center py-10">
        <section className="hero-stage w-full rounded-3xl p-6 sm:p-8">
          <header className="text-center">
            <div data-auth-intro className="inline-flex items-center justify-center gap-3">
              <span
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: 'var(--color-accent)',
                  color: 'var(--color-accent-ink)',
                }}
              >
                <ShowbyteMark className="h-6 w-6" />
              </span>
              <h1 ref={headlineRef} className="auth-hero-headline">
                Showbyte
              </h1>
            </div>
            <p
              data-auth-intro
              className="mx-auto mt-3 max-w-md text-sm leading-relaxed sm:text-base"
              style={{ color: 'var(--color-ink-2)' }}
            >
              Book tickets to concerts, conferences, sports and theatre.
            </p>
          </header>

          <nav
            data-auth-intro
            aria-label="Authentication mode"
            className="mt-6 grid grid-cols-2 rounded-xl border p-1"
            style={{
              backgroundColor: 'var(--color-paper-2)',
              borderColor: 'var(--color-rule)',
            }}
          >
            <NavLink
              ref={loginTabRef}
              to="/login"
              className="relative inline-flex min-h-[44px] items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold transition-colors"
              style={({ isActive }) => ({
                color: isActive ? 'var(--color-accent-ink)' : 'var(--color-ink-2)',
              })}
            >
              {!isRegister && (
                <span
                  ref={tabHighlightRef}
                  data-flip-id="auth-tab-pill"
                  aria-hidden="true"
                  className="absolute inset-0 rounded-lg"
                  style={{ backgroundColor: 'var(--color-accent)' }}
                />
              )}
              <span className="relative z-10">Log in</span>
            </NavLink>

            <NavLink
              ref={registerTabRef}
              to="/register"
              className="relative inline-flex min-h-[44px] items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold transition-colors"
              style={({ isActive }) => ({
                color: isActive ? 'var(--color-accent-ink)' : 'var(--color-ink-2)',
              })}
            >
              {isRegister && (
                <span
                  ref={tabHighlightRef}
                  data-flip-id="auth-tab-pill"
                  aria-hidden="true"
                  className="absolute inset-0 rounded-lg"
                  style={{ backgroundColor: 'var(--color-accent)' }}
                />
              )}
              <span className="relative z-10">Sign up</span>
            </NavLink>
          </nav>

          <div ref={panelRef} className="mt-6">
            <Outlet />
          </div>
        </section>
      </div>

      <div className="pb-12 pt-2">
        <TearableTicketGraphic variant="showcase" />
      </div>
    </main>
  )
}
