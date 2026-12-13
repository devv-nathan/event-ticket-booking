import { useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Flip,
  gsap,
  prefersReducedMotion,
  shouldAnimate,
  splitHeadlineReveal,
  useGSAP,
  useMagneticPrimaryButtons,
} from '../utils/motion'
import { ShowbyteMark } from './Icons'

const CONCERT_STAGE_VIDEO_URL = 'https://assets.mixkit.co/videos/11942/11942-720.mp4'
const CONCERT_STAGE_POSTER_URL = 'https://assets.mixkit.co/videos/11942/11942-thumb-720-0.jpg'

export function AuthCardLayout() {
  const location = useLocation()
  const isRegister = location.pathname === '/register'
  const [videoReady, setVideoReady] = useState(false)

  const scopeRef = useRef(null)
  const headlineRef = useRef(null)
  const panelRef = useRef(null)
  const tabHighlightRef = useRef(null)
  const loginTabRef = useRef(null)
  const registerTabRef = useRef(null)
  const prevPathRef = useRef(location.pathname)

  const allowVideo = !prefersReducedMotion() && !/jsdom/i.test(navigator.userAgent || '')

  useGSAP(
    () => {
      if (!shouldAnimate()) return undefined
      const split = splitHeadlineReveal(headlineRef.current)
      gsap.from('[data-auth-intro]', {
        y: 16,
        opacity: 0,
        duration: 0.48,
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
            { opacity: 0, y: 10 },
            {
              opacity: 1,
              y: 0,
              duration: 0.28,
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
    <main
      ref={scopeRef}
      className="app-shell relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-10 sm:px-6"
    >
      {allowVideo && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <video
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            poster={CONCERT_STAGE_POSTER_URL}
            onCanPlay={() => setVideoReady(true)}
            className={`h-full w-full object-cover transition-opacity duration-700 ${
              videoReady ? 'opacity-45' : 'opacity-25'
            }`}
          >
            <source src={CONCERT_STAGE_VIDEO_URL} type="video/mp4" />
          </video>
          <div className="auth-video-scrim absolute inset-0" />
        </div>
      )}

      <section className="auth-card-surface relative z-10 w-full max-w-md rounded-3xl p-8 sm:p-10">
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
            className="mx-auto mt-3 text-sm leading-relaxed sm:text-base"
            style={{ color: 'var(--color-ink-2)' }}
          >
            Book tickets to concerts, conferences, sports and theatre.
          </p>
        </header>

        <nav
          data-auth-intro
          aria-label="Authentication mode"
          className="mt-7 grid grid-cols-2 rounded-xl border p-1"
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

        <div ref={panelRef} className="mt-7">
          <Outlet />
        </div>
      </section>
    </main>
  )
}
