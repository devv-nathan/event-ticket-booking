import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { formatDateTime } from '../utils/date'
import { formatPaise } from '../utils/price'

export function BookTicketModal({ event, onClose, onBooked }) {
  const { authorizedRequest } = useAuth()
  const [ticketCountText, setTicketCountText] = useState('1')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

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
    } catch (err) {
      setError(err.message || 'Could not complete booking')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-modal-title"
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/50 px-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs font-semibold text-indigo-600">{event.event_code}</p>
            <h2 id="book-modal-title" className="text-xl font-bold text-slate-900">
              Book tickets: {event.name}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {event.venue} • {formatDateTime(event.date_time)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            ✕
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
            <div className="flex justify-between">
              <span>Ticket price</span>
              <span className="font-semibold">{formatPaise(event.ticket_price)}</span>
            </div>
            <div className="mt-1 flex justify-between">
              <span>Seats available</span>
              <span className="font-semibold">{event.seats_available}</span>
            </div>
          </div>

          <div>
            <label htmlFor="book-tickets" className="block text-sm font-medium text-slate-700">
              Number of tickets
            </label>
            <input
              id="book-tickets"
              type="number"
              min={1}
              max={event.seats_available}
              step={1}
              value={ticketCountText}
              onChange={(e) => setTicketCountText(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm">
            <span className="font-medium text-indigo-900">Total amount</span>
            <span className="text-lg font-extrabold text-indigo-900">
              {formatPaise(previewTotal)}
            </span>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800"
            >
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="btn-transition rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-transition rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Booking...' : 'Confirm booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
