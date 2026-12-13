import { useEffect, useRef } from 'react'
import { animateHeroEntrance } from '../utils/motion'
import { CalendarIcon, MapPinIcon, ShowbyteMark, TicketIcon } from './Icons'

export function AuthSplitShell({ headline, tagline, children }) {
  const scopeRef = useRef(null)

  useEffect(() => {
    return animateHeroEntrance(scopeRef.current)
  }, [])

  return (
    <main
      ref={scopeRef}
      className="app-shell flex min-h-dvh items-center justify-center px-4 py-8 sm:px-6"
    >
      <div className="mx-auto grid w-full max-w-4xl items-stretch gap-6 md:grid-cols-2">
        <section className="hero-stage flex flex-col justify-between rounded-2xl p-7 sm:p-8">
          <div>
            <div data-hero-animate className="inline-flex items-center gap-2.5">
              <span
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: 'var(--color-accent)',
                  color: 'var(--color-accent-ink)',
                }}
              >
                <ShowbyteMark className="h-5 w-5" />
              </span>
              <span className="font-display text-2xl font-extrabold tracking-tight" style={{ color: 'var(--color-ink)' }}>
                Showbyte
              </span>
            </div>

            <h1 data-hero-animate className="auth-split-headline mt-6">
              {headline}
            </h1>
            <p
              data-hero-animate
              className="mt-3 text-sm leading-relaxed sm:text-base"
              style={{ color: 'var(--color-ink-2)' }}
            >
              {tagline}
            </p>
          </div>

          <ul
            data-hero-animate
            className="mt-8 space-y-3 border-t pt-5 text-sm"
            style={{ borderColor: 'var(--color-rule)', color: 'var(--color-ink-2)' }}
          >
            <li className="flex items-center gap-2.5">
              <TicketIcon className="h-4 w-4 shrink-0" />
              <span>Real-time seat availability before you confirm.</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CalendarIcon className="h-4 w-4 shrink-0" />
              <span>Cancel confirmed bookings anytime before start time.</span>
            </li>
            <li className="flex items-center gap-2.5">
              <MapPinIcon className="h-4 w-4 shrink-0" />
              <span>Search by event name, venue, category, price, or date.</span>
            </li>
          </ul>
        </section>

        <section
          data-hero-animate
          className="surface-panel flex flex-col justify-center rounded-2xl p-7 sm:p-8"
        >
          {children}
        </section>
      </div>
    </main>
  )
}
