import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Spinner } from '../components/Icons'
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
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <section className="mb-8">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">My Bookings</h1>
          <p className="mt-1 text-sm text-slate-600">
            Review your reservations and cancel confirmed tickets before an event begins.
          </p>
        </section>

        {notice && (
          <div
            role="status"
            className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
          >
            {notice}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            {error}
          </div>
        )}

        {loading ? (
          <BookingSkeletonList />
        ) : bookings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-12 text-center">
            <p className="text-base font-semibold text-slate-700">No bookings yet</p>
            <p className="mt-1 text-sm text-slate-500">
              Head over to the events dashboard to reserve tickets.
            </p>
            <Link
              to="/"
              className="btn-transition mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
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
                  className="card-interactive flex flex-col justify-between gap-4 rounded-2xl p-5 shadow-xs sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-medium text-slate-500">
                        {booking.event.event_code}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          booking.status === 'confirmed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {booking.status}
                      </span>
                    </div>

                    <h2 className="mt-2 text-lg font-bold text-slate-900">{booking.event.name}</h2>
                    <p className="text-sm text-slate-600">
                      {booking.event.venue} • {formatDateTime(booking.event.date_time)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Booked on {formatDateTime(booking.booked_at)} • {booking.tickets} ticket(s)
                    </p>
                  </div>

                  <div className="flex flex-col items-start gap-2 sm:items-end">
                    <p className="text-xl font-extrabold text-slate-900">
                      {formatPaise(booking.total_price)}
                    </p>
                    {canCancel && (
                      <button
                        type="button"
                        disabled={cancellingId === booking.id}
                        onClick={() => handleCancel(booking.id)}
                        className="btn-transition inline-flex items-center gap-2 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-1.5 text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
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
