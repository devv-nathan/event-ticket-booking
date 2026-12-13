import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { formatDateTime } from '../utils/date'
import { animateModalClose, animateModalOpen, pressButtonFeedback } from '../utils/motion'
import { formatPaise } from '../utils/price'
import { CalendarIcon, CloseIcon, MapPinIcon, Spinner } from './Icons'

export function BookTicketModal({ event, onClose, onBooked }) {
  const { authorizedRequest } = useAuth()
  const [ticketCountText, setTicketCountText] = useState('1')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const inputRef = useRef(null)
  const previousFocusRef = useRef(null)
  const backdropRef = useRef(null)
  const panelRef = useRef(null)
  const closingRef = useRef(false)

  const requestClose = useCallback(() => {
    if (closingRef.current) return
    closingRef.current = true
    animateModalClose(backdropRef.current, panelRef.current, () => {
      onClose()
    })
  }, [onClose])

  useEffect(() => {
    previousFocusRef.current = document.activeElement
    inputRef.current?.focus()
    const stopOpenAnim = animateModalOpen(backdropRef.current, panelRef.current)

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        e.preventDefault()
        requestClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      stopOpenAnim()
      window.removeEventListener('keydown', handleKeyDown)
      previousFocusRef.current?.focus?.()
    }
  }, [requestClose])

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
      </div>
    </div>
  )
}
