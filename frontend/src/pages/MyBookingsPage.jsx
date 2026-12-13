import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarIcon, MapPinIcon, Spinner, TicketIcon } from '../components/Icons'
import { Navbar } from '../components/Navbar'
import { BookingSkeletonList } from '../components/Skeletons'
import { useAuth } from '../context/AuthContext'
import { formatDateTime } from '../utils/date'
import {
  gsap,
  pressButtonFeedback,
  ScrollTrigger,
  shouldAnimate,
  splitHeadlineReveal,
  useGSAP,
  useMagneticPrimaryButtons,
} from '../utils/motion'
import { formatPaise } from '../utils/price'

export function MyBookingsPage() {
  const { authorizedRequest } = useAuth()
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [cancellingId, setCancellingId] = useState(null)

  const pageRef = useRef(null)
  const heroRef = useRef(null)
  const headlineRef = useRef(null)
  const listRef = useRef(null)

  useGSAP(
    () => {
      if (!shouldAnimate()) return undefined
      const split = splitHeadlineReveal(headlineRef.current)
      gsap.from('[data-hero-item]', {
        y: 16,
        opacity: 0,
        duration: 0.48,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      })
      return () => split?.revert?.()
    },
    { scope: heroRef },
  )

  useGSAP(
    () => {
      if (!shouldAnimate() || loading || !listRef.current) return undefined
      const cards = listRef.current.querySelectorAll('[data-ticket-card]')
      if (!cards.length) return undefined

      gsap.set(cards, { opacity: 0, y: 22 })
      ScrollTrigger.batch(cards, {
        start: 'top 95%',
        once: true,
        onEnter: (batch) => {
          gsap.to(batch, {
            opacity: 1,
            y: 0,
            duration: 0.45,
            stagger: 0.08,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          })
        },
      })
      ScrollTrigger.refresh()
      return undefined
    },
    { scope: listRef, dependencies: [bookings, loading] },
  )

  useMagneticPrimaryButtons(pageRef, [bookings, loading])

  const loadBookings = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await authorizedRequest('/api/bookings/me')
      setBookings(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err.message || 'Failed to load bookings')
    } finally {
      setLoading(false)
    }
  }, [authorizedRequest])

  useEffect(() => {
    loadBookings()
  }, [loadBookings])

  async function handleCancel(bookingId) {
    setError('')
    setNotice('')
    setCancellingId(bookingId)
    try {
      const updated = await authorizedRequest(`/api/bookings/${bookingId}/cancel`, {
        method: 'POST',
      })
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? updated : b)))
      setNotice(`Booking #${bookingId} cancelled and seats returned.`)
    } catch (err) {
      setError(err.message || 'Could not cancel booking')
    } finally {
      setCancellingId(null)
    }
  }

  return (
    <div ref={pageRef} className="app-shell">
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 pb-10 pt-5 sm:px-6">
        <section ref={heroRef} className="hero-stage mb-6 rounded-2xl px-6 py-5 sm:px-7">
          <h1 ref={headlineRef} className="hero-headline">
            My Bookings
          </h1>
          <p
            data-hero-item
            className="mt-1.5 text-sm sm:text-base"
            style={{ color: 'var(--color-ink-2)' }}
          >
            View your reserved tickets and cancel confirmed bookings before an event starts.
          </p>
        </section>

        {notice && (
          <div role="status" className="alert-success mb-6">
            {notice}
          </div>
        )}

        {error && (
          <div role="alert" className="alert-error mb-6">
            {error}
          </div>
        )}

        {loading ? (
          <BookingSkeletonList />
        ) : bookings.length === 0 ? (
          <div
            className="rounded-2xl border border-dashed px-6 py-12 text-center"
            style={{
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            <TicketIcon className="mx-auto h-8 w-8" />
            <p className="font-display mt-3 text-xl font-bold" style={{ color: 'var(--color-ink)' }}>
              No bookings yet
            </p>
            <p className="mt-1 text-sm" style={{ color: 'var(--color-ink-2)' }}>
              Head over to the events dashboard to reserve your first tickets.
            </p>
            <Link
              to="/"
              className="btn-primary mt-4 inline-flex items-center rounded-lg px-4 py-2 text-sm font-semibold"
            >
              Browse Events
            </Link>
          </div>
        ) : (
          <section ref={listRef} className="space-y-4">
            {bookings.map((booking) => {
              const eventNotStarted = new Date(booking.event.date_time) > new Date()
              const canCancel = booking.status === 'confirmed' && eventNotStarted

              return (
                <article
                  key={booking.id}
                  data-ticket-card
                  className="ticket-stub"
                >
                  <div className="p-5 pb-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold" style={{ color: 'var(--color-accent)' }}>
                        {booking.event.event_code}
                      </span>
                      <span
                        className="rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize"
                        style={
                          booking.status === 'confirmed'
                            ? {
                                backgroundColor: 'var(--color-success-bg)',
                                borderColor: 'var(--color-success-border)',
                                color: 'var(--color-success-ink)',
                              }
                            : {
                                backgroundColor: 'var(--color-paper-2)',
                                borderColor: 'var(--color-rule)',
                                color: 'var(--color-ink-2)',
                              }
                        }
                      >
                        {booking.status}
                      </span>
                    </div>

                    <h2 className="font-display mt-2.5 text-2xl font-bold leading-tight" style={{ color: 'var(--color-ink)' }}>
                      {booking.event.name}
                    </h2>

                    <dl className="mt-2.5 space-y-1.5 text-sm" style={{ color: 'var(--color-ink-2)' }}>
                      <div className="flex items-center gap-2">
                        <MapPinIcon className="h-4 w-4 shrink-0" />
                        <dd>{booking.event.venue}</dd>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <CalendarIcon className="h-4 w-4 shrink-0" />
                        <dd className="tabular-nums">Starts {formatDateTime(booking.event.date_time)}</dd>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <TicketIcon className="h-4 w-4 shrink-0" />
                        <dd className="tabular-nums">
                          {booking.tickets} ticket(s) reserved on {formatDateTime(booking.booked_at)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="ticket-perforation" aria-hidden="true" />

                  <div className="flex flex-wrap items-center justify-between gap-4 p-5 pt-4">
                    <div>
                      <span className="block text-xs font-medium" style={{ color: 'var(--color-muted)' }}>
                        Total paid
                      </span>
                      <p className="ticket-price">{formatPaise(booking.total_price)}</p>
                    </div>
                    {canCancel && (
                      <button
                        type="button"
                        disabled={cancellingId === booking.id}
                        onClick={() => handleCancel(booking.id)}
                        onPointerDown={(e) => pressButtonFeedback(e.currentTarget, true)}
                        onPointerUp={(e) => pressButtonFeedback(e.currentTarget, false)}
                        onPointerLeave={(e) => pressButtonFeedback(e.currentTarget, false)}
                        className="btn-danger inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold"
                      >
                        {cancellingId === booking.id && <Spinner className="h-4 w-4" />}
                        <span>{cancellingId === booking.id ? 'Cancelling...' : 'Cancel booking'}</span>
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </section>
        )}
      </main>
    </div>
  )
}
