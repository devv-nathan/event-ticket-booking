import { useEffect, useRef } from 'react'
import { animateHeroEntrance } from '../utils/motion'
import { ShowbyteMark } from './Icons'

export function AuthMarqueeShell({ headline, tagline, stubTag, stubTitle, stubDetail, children }) {
  const scopeRef = useRef(null)

  useEffect(() => {
    return animateHeroEntrance(scopeRef.current)
  }, [])

  return (
    <main ref={scopeRef} className="app-shell flex items-center px-4 py-8 sm:px-6 lg:py-12">
      <div className="mx-auto grid w-full max-w-6xl items-center gap-8 lg:grid-cols-12 lg:gap-10">
        <section className="marquee-hero rounded-3xl p-7 sm:p-10 lg:col-span-7">
          <div data-hero-animate className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2.5">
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
            <span
              className="rounded-full border px-3 py-1 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--color-accent-soft)',
                borderColor: 'var(--color-accent-border)',
                color: 'var(--color-gold)',
              }}
            >
              Night Box Office
            </span>
          </div>

          <h1 data-hero-animate className="marquee-split-headline mt-7">
            {headline}
          </h1>
          <p
            data-hero-animate
            className="mt-4 max-w-xl text-base leading-relaxed"
            style={{ color: 'var(--color-ink-2)' }}
          >
            {tagline}
          </p>

          <div
            data-hero-animate
            aria-hidden="true"
            className="ticket-stub mt-8 max-w-md"
            style={{ '--stub-notch-bg': 'var(--color-paper-2)' }}
          >
            <div className="flex items-start justify-between gap-4 p-5 pb-4">
              <div className="min-w-0">
                <p className="font-mono text-xs font-semibold" style={{ color: 'var(--color-accent)' }}>
                  {stubTag}
                </p>
                <p className="font-display mt-1.5 text-2xl font-bold leading-tight" style={{ color: 'var(--color-ink)' }}>
                  {stubTitle}
                </p>
                <p className="mt-1 text-xs" style={{ color: 'var(--color-ink-2)' }}>
                  {stubDetail}
                </p>
              </div>
              <div className="ticket-date-stamp shrink-0 rounded-xl px-3 py-2 text-center tabular-nums">
                <span className="font-display block text-2xl font-extrabold leading-none" style={{ color: 'var(--color-gold)' }}>
                  24
                </span>
                <span className="mt-0.5 block text-xs font-semibold" style={{ color: 'var(--color-ink)' }}>
                  TONIGHT
                </span>
              </div>
            </div>
            <div className="ticket-perforation" />
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 text-xs font-medium" style={{ color: 'var(--color-ink-2)' }}>
              <span>Admit One</span>
              <span className="font-semibold" style={{ color: 'var(--color-gold)' }}>
                Instant Pass
              </span>
            </div>
          </div>
        </section>

        <section data-hero-animate className="surface-panel rounded-2xl p-6 sm:p-8 lg:col-span-5">
          {children}
        </section>
      </div>
    </main>
  )
}
