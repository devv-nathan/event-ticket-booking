import { useRef } from 'react'
import { gsap, shouldAnimate, useGSAP } from '../utils/motion'
import { ShowbyteMark } from './Icons'

export function TearableTicketGraphic({ variant = 'compact' }) {
  const wrapRef = useRef(null)
  const mainHalfRef = useRef(null)
  const stubHalfRef = useRef(null)
  const isCompact = variant === 'compact'

  useGSAP(
    () => {
      if (!shouldAnimate() || !wrapRef.current) return

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: wrapRef.current,
          start: isCompact ? 'top 88px' : 'center center',
          end: isCompact ? '+=180' : '+=240',
          pin: wrapRef.current,
          pinSpacing: !isCompact,
          scrub: 0.5,
          refreshPriority: 10,
        },
      })

      tl.to(
        mainHalfRef.current,
        {
          x: -16,
          y: isCompact ? -10 : -4,
          rotation: -3,
          opacity: isCompact ? 0 : 0.92,
          ease: 'none',
        },
        0,
      ).to(
        stubHalfRef.current,
        {
          x: 26,
          y: 22,
          rotation: 10,
          opacity: isCompact ? 0 : 0.3,
          ease: 'none',
        },
        0,
      )
    },
    { scope: wrapRef, dependencies: [isCompact], revertOnUpdate: true },
  )

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      className={isCompact ? 'hidden shrink-0 md:block' : 'mx-auto w-full max-w-sm'}
    >
      <div className="flex items-stretch">
        <div
          ref={mainHalfRef}
          className="surface-panel flex items-center gap-3 rounded-l-xl border-r-0 px-4 py-3"
        >
          <span
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
            style={{
              backgroundColor: 'var(--color-accent)',
              color: 'var(--color-accent-ink)',
            }}
          >
            <ShowbyteMark className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="font-display text-lg font-bold leading-none" style={{ color: 'var(--color-ink)' }}>
              Showbyte
            </p>
            <p className="mt-1 text-xs font-medium" style={{ color: 'var(--color-ink-2)' }}>
              Ticket stub
            </p>
          </div>
        </div>

        <div
          className="ticket-perforation-vertical"
          style={{
            '--stub-notch-bg': isCompact ? 'var(--color-surface)' : 'var(--color-paper)',
          }}
        />

        <div
          ref={stubHalfRef}
          className="surface-panel flex flex-col justify-center rounded-r-xl border-l-0 px-3.5 py-3 text-center"
        >
          <span className="text-xs font-semibold" style={{ color: 'var(--color-gold)' }}>
            Stub
          </span>
          <span className="font-mono text-base font-bold leading-none" style={{ color: 'var(--color-ink)' }}>
            #01
          </span>
        </div>
      </div>
    </div>
  )
}
