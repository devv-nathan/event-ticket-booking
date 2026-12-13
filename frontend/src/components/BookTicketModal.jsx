import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { formatDateTime } from '../utils/date'
import {
  animateModalClose,
  gsap,
  pressButtonFeedback,
  shouldAnimate,
  useGSAP,
  useMagneticPrimaryButtons,
} from '../utils/motion'
import { formatPaise } from '../utils/price'
import { CalendarIcon, CloseIcon, MapPinIcon, Spinner } from './Icons'

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']

function SeatOdometer({ previousSeats, remainingSeats }) {
  const wrapRef = useRef(null)
  const prevStr = String(Math.max(0, previousSeats))
  const nextStr = String(Math.max(0, remainingSeats))
  const width = Math.max(prevStr.length, nextStr.length)
  const prevDigits = prevStr.padStart(width, '0').split('').map(Number)
  const nextDigits = nextStr.padStart(width, '0').split('').map(Number)

  useGSAP(
    () => {
      if (!shouldAnimate() || !wrapRef.current) return
      const cols = wrapRef.current.querySelectorAll('[data-odometer-col]')
      cols.forEach((col, index) => {
        const fromDigit = prevDigits[index] ?? 0
        const toDigit = nextDigits[index] ?? 0
        gsap.fromTo(
          col,
          { yPercent: -(fromDigit * 10) },
          {
            yPercent: -(toDigit * 10),
            duration: 0.65,
            delay: 0.35 + index * 0.08,
            ease: 'power3.inOut',
          },
        )
      })
    },
    { scope: wrapRef, dependencies: [previousSeats, remainingSeats] },
  )

  return (
    <div ref={wrapRef} className="inline-flex items-center gap-1" aria-hidden="true">
      {nextDigits.map((digit, idx) => (
        <span key={idx} className="odometer-window">
          <span
            data-odometer-col
            className="odometer-col"
            style={!shouldAnimate() ? { transform: `translateY(-${digit * 10}%)` } : undefined}
          >
            {DIGITS.map((d) => (
              <span key={d} className="h-7 leading-7">
                {d}
              </span>
            ))}
          </span>
        </span>
      ))}
    </div>
  )
}

export function BookTicketModal({ event, onClose, onBooked }) {
  const { authorizedRequest } = useAuth()
  const [ticketCountText, setTicketCountText] = useState('1')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [issuedState, setIssuedState] = useState(null)

  const inputRef = useRef(null)
  const doneButtonRef = useRef(null)
  const previousFocusRef = useRef(null)
  const backdropRef = useRef(null)
  const panelRef = useRef(null)
  const printStageRef = useRef(null)
  const printedTicketRef = useRef(null)
  const printedStubRef = useRef(null)
  const closingRef = useRef(false)

  const requestClose = useCallback(() => {
    if (closingRef.current) return
    closingRef.current = true
    animateModalClose(backdropRef.current, panelRef.current, () => {
      onClose()
    })
  }, [onClose])

  useGSAP(
    () => {
      if (!shouldAnimate() || !backdropRef.current || !panelRef.current) return
      const tl = gsap.timeline()
      tl.fromTo(
        backdropRef.current,
        { opacity: 0 },
        { opacity: 1, duration: 0.22, ease: 'power2.out', clearProps: 'opacity' },
        0,
      ).fromTo(
        panelRef.current,
        { opacity: 0, y: 24, scale: 0.96 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.34,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        },
        0.02,
      )
    },
    { scope: backdropRef },
  )

  useGSAP(
    () => {
      if (!issuedState || !shouldAnimate()) return
      const tl = gsap.timeline()
      tl.fromTo(
        printedTicketRef.current,
        { yPercent: -108, opacity: 0 },
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.56,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        },
      ).to(printedStubRef.current, {
        y: 10,
        rotation: 2.5,
        opacity: 0.92,
        duration: 0.34,
        ease: 'power2.out',
      })
    },
    { scope: printStageRef, dependencies: [issuedState] },
  )

  useMagneticPrimaryButtons(panelRef, [issuedState])

  useEffect(() => {
    previousFocusRef.current = document.activeElement
    inputRef.current?.focus()

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        e.preventDefault()
        requestClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      previousFocusRef.current?.focus?.()
    }
  }, [requestClose])

  useEffect(() => {
    if (issuedState) {
      doneButtonRef.current?.focus()
    }
  }, [issuedState])

  const parsedCount = /^\d+$/.test(ticketCountText.trim()) ? Number(ticketCountText.trim()) : 0
  const previewTotal = parsedCount > 0 ? event.ticket_price * parsedCount : 0

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    const trimmed = ticketCountText.trim()
    if (!/^\d+$/.test(trimmed)) {
      setError('Enter a whole number of tickets')
      return
    }
    const tickets = Number(trimmed)
    if (tickets < 1) {
      setError('You must book at least 1 ticket')
      return
    }
    if (tickets > event.seats_available) {
      setError(`Cannot exceed ${event.seats_available} available seats`)
      return
    }

    setSubmitting(true)
    try {
      const booking = await authorizedRequest(`/api/events/${event.id}/book`, {
        method: 'POST',
        body: { tickets },
      })
      onBooked(booking)
      setIssuedState({
        booking,
        previousSeats: event.seats_available,
        remainingSeats: Math.max(0, event.seats_available - booking.tickets),
      })
    } catch (err) {
      setError(err.message || 'Could not complete booking')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      ref={backdropRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          requestClose()
        }
      }}
      className="modal-backdrop fixed inset-0 z-40 grid place-items-center px-4 py-6"
    >
      <div
        ref={panelRef}
        className="modal-panel relative w-full max-w-md overflow-hidden rounded-2xl"
        style={{ '--stub-notch-bg': 'var(--color-paper)' }}
      >
        {issuedState ? (
          <div ref={printStageRef} className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs font-semibold" style={{ color: 'var(--color-gold)' }}>
                  #{issuedState.booking.id}
                </p>
                <h2 id="book-modal-title" className="font-display mt-1 text-2xl font-bold leading-tight">
                  Ticket issued
                </h2>
              </div>
              <button
                type="button"
                onClick={requestClose}
                aria-label="Close booking dialog"
                className="btn-secondary inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4">
              <div className="printer-slot" aria-hidden="true" />
              <div className="overflow-hidden pt-2">
                <div
                  ref={printedTicketRef}
                  className="rounded-xl border"
                  style={{
                    backgroundColor: 'var(--color-surface)',
                    borderColor: 'var(--color-accent-border)',
                  }}
                >
                  <div className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold" style={{ color: 'var(--color-accent)' }}>
                        {issuedState.booking.event.event_code}
                      </span>
                      <span className="tabular-nums text-xs font-medium" style={{ color: 'var(--color-ink-2)' }}>
                        {issuedState.booking.tickets} ticket(s)
                      </span>
                    </div>
                    <p className="font-display mt-1.5 text-xl font-bold" style={{ color: 'var(--color-ink)' }}>
                      {issuedState.booking.event.name}
                    </p>
                    <p className="mt-1 text-xs" style={{ color: 'var(--color-ink-2)' }}>
                      {issuedState.booking.event.venue}
                    </p>
                  </div>

                  <div className="ticket-perforation" aria-hidden="true" />

                  <div
                    ref={printedStubRef}
                    className="flex items-center justify-between gap-3 p-4"
                    style={{ backgroundColor: 'var(--color-paper-2)' }}
                  >
                    <div>
                      <span className="block text-xs" style={{ color: 'var(--color-muted)' }}>
                        Total paid
                      </span>
                      <span className="font-display tabular-nums text-2xl font-bold" style={{ color: 'var(--color-gold)' }}>
                        {formatPaise(issuedState.booking.total_price)}
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="block text-xs" style={{ color: 'var(--color-muted)' }}>
                        Seats left
                      </span>
                      <SeatOdometer
                        previousSeats={issuedState.previousSeats}
                        remainingSeats={issuedState.remainingSeats}
                      />
                      <span className="sr-only">
                        Remaining seats: {issuedState.remainingSeats}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <Link
                to="/bookings"
                onClick={requestClose}
                className="btn-secondary inline-flex items-center rounded-lg px-4 py-2 text-sm font-medium"
              >
                View My Bookings
              </Link>
              <button
                ref={doneButtonRef}
                type="button"
                onClick={requestClose}
                onPointerDown={(e) => pressButtonFeedback(e.currentTarget, true)}
                onPointerUp={(e) => pressButtonFeedback(e.currentTarget, false)}
                onPointerLeave={(e) => pressButtonFeedback(e.currentTarget, false)}
                className="btn-primary rounded-lg px-5 py-2 text-sm font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="p-6 pb-5">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-mono text-xs font-semibold" style={{ color: 'var(--color-accent)' }}>
                    {event.event_code}
                  </p>
                  <h2 id="book-modal-title" className="font-display mt-1 text-2xl font-bold leading-tight">
                    Book tickets: {event.name}
                  </h2>
                  <dl className="mt-2.5 space-y-1 text-xs" style={{ color: 'var(--color-ink-2)' }}>
                    <div className="flex items-center gap-1.5">
                      <MapPinIcon className="h-3.5 w-3.5 shrink-0" />
                      <dd>{event.venue}</dd>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <CalendarIcon className="h-3.5 w-3.5 shrink-0" />
                      <dd className="tabular-nums">{formatDateTime(event.date_time)}</dd>
                    </div>
                  </dl>
                </div>
                <button
                  type="button"
                  onClick={requestClose}
                  onPointerDown={(e) => pressButtonFeedback(e.currentTarget, true)}
                  onPointerUp={(e) => pressButtonFeedback(e.currentTarget, false)}
                  onPointerLeave={(e) => pressButtonFeedback(e.currentTarget, false)}
                  aria-label="Close booking dialog"
                  className="btn-secondary inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
                >
                  <CloseIcon className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="ticket-perforation" aria-hidden="true" />

            <form noValidate onSubmit={handleSubmit} className="space-y-4 p-6 pt-5">
              <dl
                className="rounded-xl border p-3.5 text-sm"
                style={{
                  backgroundColor: 'var(--color-paper-2)',
                  borderColor: 'var(--color-rule)',
                  color: 'var(--color-ink-2)',
                }}
              >
                <div className="flex justify-between">
                  <dt>Ticket price</dt>
                  <dd className="tabular-nums font-semibold" style={{ color: 'var(--color-ink)' }}>
                    {formatPaise(event.ticket_price)}
                  </dd>
                </div>
                <div className="mt-1.5 flex justify-between">
                  <dt>Seats available</dt>
                  <dd className="tabular-nums font-semibold" style={{ color: 'var(--color-gold)' }}>
                    {event.seats_available}
                  </dd>
                </div>
              </dl>

              <div>
                <label htmlFor="book-tickets" className="field-label">
                  Number of tickets
                </label>
                <input
                  ref={inputRef}
                  id="book-tickets"
                  type="number"
                  min={1}
                  max={event.seats_available}
                  step={1}
                  value={ticketCountText}
                  onChange={(e) => setTicketCountText(e.target.value)}
                  className="field-input mt-1 tabular-nums"
                />
              </div>

              <div
                className="flex items-center justify-between rounded-xl border px-4 py-3 text-sm"
                style={{
                  backgroundColor: 'var(--color-accent-soft)',
                  borderColor: 'var(--color-accent-border)',
                  color: 'var(--color-ink)',
                }}
              >
                <span className="font-medium">Total amount</span>
                <span className="font-display tabular-nums text-2xl font-bold" style={{ color: 'var(--color-gold)' }}>
                  {formatPaise(previewTotal)}
                </span>
              </div>

              {error && (
                <div role="alert" className="alert-error">
                  {error}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={requestClose}
                  onPointerDown={(e) => pressButtonFeedback(e.currentTarget, true)}
                  onPointerUp={(e) => pressButtonFeedback(e.currentTarget, false)}
                  onPointerLeave={(e) => pressButtonFeedback(e.currentTarget, false)}
                  className="btn-secondary rounded-lg px-4 py-2 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  onPointerDown={(e) => pressButtonFeedback(e.currentTarget, true)}
                  onPointerUp={(e) => pressButtonFeedback(e.currentTarget, false)}
                  onPointerLeave={(e) => pressButtonFeedback(e.currentTarget, false)}
                  className="btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-2 text-sm font-semibold"
                >
                  {submitting && <Spinner className="h-4 w-4" />}
                  <span>{submitting ? 'Booking...' : 'Confirm booking'}</span>
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
