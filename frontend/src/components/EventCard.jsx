import { useEffect, useRef } from 'react'
import { formatDateParts, formatDateTime } from '../utils/date'
import {
  animateSeatCounter,
  gsap,
  supportsDesktopPointer,
  useGSAP,
} from '../utils/motion'
import { formatPaise } from '../utils/price'
import { CategoryCover } from './CategoryCover'
import { MapPinIcon } from './Icons'

export function EventCard({ event, children }) {
  const isSoldOut = event.seats_available <= 0
  const hasStarted = new Date(event.date_time) <= new Date()
  const isLowSeats = !isSoldOut && !hasStarted && event.seats_available <= 5
  const dateParts = formatDateParts(event.date_time)

  const sceneRef = useRef(null)
  const cardRef = useRef(null)
  const glowRef = useRef(null)
  const seatBadgeRef = useRef(null)
  const prevSeatsRef = useRef(event.seats_available)

  useGSAP(
    (_context, contextSafe) => {
      const card = cardRef.current
      const glow = glowRef.current
      if (!card || !glow || !supportsDesktopPointer()) return undefined

      const tiltX = gsap.quickTo(card, 'rotateY', { duration: 0.28, ease: 'power3.out' })
      const tiltY = gsap.quickTo(card, 'rotateX', { duration: 0.28, ease: 'power3.out' })
      const glowX = gsap.quickTo(glow, 'x', { duration: 0.22, ease: 'power3.out' })
      const glowY = gsap.quickTo(glow, 'y', { duration: 0.22, ease: 'power3.out' })

      const onMove = contextSafe((e) => {
        const rect = card.getBoundingClientRect()
        const relX = (e.clientX - rect.left) / rect.width
        const relY = (e.clientY - rect.top) / rect.height
        tiltX((relX - 0.5) * 9)
        tiltY((0.5 - relY) * 9)
        glowX(e.clientX - rect.left)
        glowY(e.clientY - rect.top)
        gsap.to(glow, { opacity: 1, duration: 0.2, overwrite: 'auto' })
      })

      const onLeave = contextSafe(() => {
        gsap.to(card, {
          rotateX: 0,
          rotateY: 0,
          duration: 0.35,
          ease: 'power2.out',
          overwrite: 'auto',
          clearProps: 'transform',
        })
        gsap.to(glow, { opacity: 0, duration: 0.25, overwrite: 'auto' })
      })

      card.addEventListener('pointermove', onMove)
      card.addEventListener('pointerleave', onLeave)
      return () => {
        card.removeEventListener('pointermove', onMove)
        card.removeEventListener('pointerleave', onLeave)
      }
    },
    { scope: sceneRef },
  )

  useEffect(() => {
    const prev = prevSeatsRef.current
    const next = event.seats_available
    if (prev !== next) {
      prevSeatsRef.current = next
      if (!hasStarted) {
        return animateSeatCounter(seatBadgeRef.current, prev, next)
      }
    }
    return undefined
  }, [event.seats_available, hasStarted])

  let statusText = `${event.seats_available} seats left`
  let statusStyle = {
    backgroundColor: 'var(--color-success-bg)',
    borderColor: 'var(--color-success-border)',
    color: 'var(--color-success-ink)',
  }

  if (isSoldOut) {
    statusText = 'Sold out'
    statusStyle = {
      backgroundColor: 'var(--color-error-bg)',
      borderColor: 'var(--color-error-border)',
      color: 'var(--color-error-ink)',
    }
  } else if (hasStarted) {
    statusText = 'Event started'
    statusStyle = {
      backgroundColor: 'var(--color-paper-2)',
      borderColor: 'var(--color-rule)',
      color: 'var(--color-muted)',
    }
  } else if (isLowSeats) {
    statusText = `Only ${event.seats_available} left`
    statusStyle = {
      backgroundColor: 'var(--color-warn-bg)',
      borderColor: 'var(--color-warn-border)',
      color: 'var(--color-warn-ink)',
    }
  }

  return (
    <div ref={sceneRef} className="ticket-tilt-stage" data-flip-card data-flip-id={`event-${event.id}`}>
      <article ref={cardRef} data-ticket-card className="ticket-stub">
        <div ref={glowRef} aria-hidden="true" className="ticket-glow" />

        <div className="relative z-10">
          <CategoryCover category={event.category} eventCode={event.event_code} />

          <div className={`p-5 pb-4 ${isSoldOut || hasStarted ? 'opacity-80' : ''}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2
                  className="font-display text-2xl font-bold leading-tight"
                  style={{ color: 'var(--color-ink)' }}
                >
                  {event.name}
                </h2>
                <div className="mt-2.5 flex items-center gap-1.5 text-sm" style={{ color: 'var(--color-ink-2)' }}>
                  <MapPinIcon className="h-4 w-4 shrink-0" />
                  <span className="min-w-0 truncate">{event.venue}</span>
                </div>
                <p className="mt-1 text-xs tabular-nums" style={{ color: 'var(--color-muted)' }}>
                  {formatDateTime(event.date_time)}
                </p>
              </div>

              <time
                dateTime={event.date_time}
                aria-hidden="true"
                className="ticket-date-stamp shrink-0 rounded-xl px-3 py-2 text-center tabular-nums"
              >
                <span
                  className="font-display block text-3xl font-extrabold leading-none"
                  style={{ color: 'var(--color-gold)' }}
                >
                  {dateParts.day}
                </span>
                <span className="mt-1 block text-xs font-semibold" style={{ color: 'var(--color-ink)' }}>
                  {dateParts.monthYear}
                </span>
                <span className="mt-0.5 block font-mono text-xs" style={{ color: 'var(--color-ink-2)' }}>
                  {dateParts.time}
                </span>
              </time>
            </div>
          </div>
        </div>

        <div className="ticket-perforation relative z-10" aria-hidden="true" />

        <div className="relative z-10 p-5 pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <span className="block text-xs font-medium" style={{ color: 'var(--color-muted)' }}>
                Ticket price
              </span>
              <span className="ticket-price">{formatPaise(event.ticket_price)}</span>
            </div>
            <span
              ref={seatBadgeRef}
              className="tabular-nums rounded-full border px-2.5 py-1 text-xs font-semibold"
              style={statusStyle}
            >
              {statusText}
            </span>
          </div>
          {children && <div className="mt-4">{children}</div>}
        </div>
      </article>
    </div>
  )
}
