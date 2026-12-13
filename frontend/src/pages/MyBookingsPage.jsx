import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarIcon, MapPinIcon, Spinner, TicketIcon } from '../components/Icons'
import { Navbar } from '../components/Navbar'
import { BookingSkeletonList } from '../components/Skeletons'
import { useAuth } from '../context/AuthContext'
import { formatDateTime } from '../utils/date'
import { formatPaise } from '../utils/price'

export function MyBookingsPage() {
  const { authorizedRequest } = useAuth()
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [cancellingId, setCancellingId] = useState(null)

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
    <div className="app-shell">
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <section className="mb-6">
          <h1 className="text-3xl font-bold tracking-tight" style={{ color: 'var(--color-ink)' }}>
            My Bookings
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--color-ink-2)' }}>
            Review your reservations and cancel confirmed tickets before an event begins.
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
            className="rounded-xl border border-dashed px-6 py-12 text-center"
            style={{
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-muted)',
            }}
          >
            <TicketIcon className="mx-auto h-8 w-8" />
            <p className="mt-3 text-base font-semibold" style={{ color: 'var(--color-ink)' }}>
              No bookings yet
            </p>
            <p className="mt-1 text-sm" style={{ color: 'var(--color-ink-2)' }}>
              Head over to the events dashboard to reserve tickets.
            </p>
            <Link
              to="/"
              className="btn-primary mt-4 inline-flex items-center rounded-lg px-4 py-2 text-sm font-semibold"
            >
              Browse Events
            </Link>
          </div>
        ) : (
          <section className="space-y-4">
            {bookings.map((booking) => {
              const eventNotStarted = new Date(booking.event.date_time) > new Date()
              const canCancel = booking.status === 'confirmed' && eventNotStarted

              return (
                <article
                  key={booking.id}
                  className="card-interactive flex flex-col justify-between gap-4 rounded-xl p-5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-medium" style={{ color: 'var(--color-ink-2)' }}>
                        {booking.event.event_code}
                      </span>
                      <span
                        className="rounded-full px-2.5 py-0.5 text-xs font-medium capitalize"
                        style={
                          booking.status === 'confirmed'
                            ? {
                                backgroundColor: 'var(--color-success-bg)',
                                color: 'var(--color-success-ink)',
                              }
                            : {
                                backgroundColor: 'var(--color-paper-2)',
                                color: 'var(--color-ink-2)',
                              }
                        }
                      >
                        {booking.status}
                      </span>
                    </div>

                    <h2 className="mt-2 text-lg font-bold" style={{ color: 'var(--color-ink)' }}>
                      {booking.event.name}
                    </h2>

                    <dl className="mt-2 space-y-1 text-sm" style={{ color: 'var(--color-ink-2)' }}>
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

                  <div className="flex flex-col items-start gap-2 sm:items-end">
                    <p className="tabular-nums text-xl font-bold" style={{ color: 'var(--color-ink)' }}>
                      {formatPaise(booking.total_price)}
                    </p>
                    {canCancel && (
                      <button
                        type="button"
                        disabled={cancellingId === booking.id}
                        onClick={() => handleCancel(booking.id)}
                        className="btn-danger inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold"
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
