import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookTicketModal } from '../components/BookTicketModal'
import { EventCard } from '../components/EventCard'
import { TicketIcon } from '../components/Icons'
import { Navbar } from '../components/Navbar'
import { EventSkeletonGrid } from '../components/Skeletons'
import { useAuth } from '../context/AuthContext'
import { EVENT_CATEGORIES } from '../utils/categories'
import { animateCardsOnScroll, animateHeroEntrance, pressButtonFeedback } from '../utils/motion'
import { formatPaise, parseRupeesToPaise } from '../utils/price'

const INITIAL_FILTERS = {
  name: '',
  venue: '',
  category: '',
  start_date: '',
  end_date: '',
  min_price: '',
  max_price: '',
}

export function EventsPage() {
  const { authorizedRequest } = useAuth()
  const [events, setEvents] = useState([])
  const [filters, setFilters] = useState(INITIAL_FILTERS)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [bookingSuccess, setBookingSuccess] = useState('')
  const [selectedEvent, setSelectedEvent] = useState(null)

  const heroRef = useRef(null)
  const gridRef = useRef(null)

  useEffect(() => {
    return animateHeroEntrance(heroRef.current)
  }, [])

  useEffect(() => {
    if (loading || events.length === 0) return undefined
    return animateCardsOnScroll(gridRef.current)
  }, [loading, events])

  const loadAllEvents = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await authorizedRequest('/api/events')
      setEvents(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err.message || 'Failed to load events')
    } finally {
      setLoading(false)
    }
  }, [authorizedRequest])

  useEffect(() => {
    loadAllEvents()
  }, [loadAllEvents])

  function handleFilterChange(field, value) {
    setFilters((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSearchSubmit(event) {
    event.preventDefault()
    setError('')
    setBookingSuccess('')

    const params = new URLSearchParams()
    if (filters.name.trim()) params.set('name', filters.name.trim())
    if (filters.venue.trim()) params.set('venue', filters.venue.trim())
    if (filters.category) params.set('category', filters.category)
    if (filters.start_date) params.set('start_date', filters.start_date)
    if (filters.end_date) params.set('end_date', filters.end_date)

    try {
      if (filters.min_price.trim()) {
        params.set('min_price', String(parseRupeesToPaise(filters.min_price)))
      }
      if (filters.max_price.trim()) {
        params.set('max_price', String(parseRupeesToPaise(filters.max_price)))
      }
    } catch (err) {
      setError(err.message)
      return
    }

    const queryString = params.toString()
    if (!queryString) {
      await loadAllEvents()
      return
    }

    setLoading(true)
    try {
      const data = await authorizedRequest(`/api/events/search?${queryString}`)
      setEvents(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err.message || 'Search failed')
    } finally {
      setLoading(false)
    }
  }

  async function handleReset() {
    setFilters(INITIAL_FILTERS)
    setBookingSuccess('')
    await loadAllEvents()
  }

  function handleBooked(booking) {
    setEvents((prev) =>
      prev.map((evt) =>
        evt.id === booking.event_id
          ? { ...evt, seats_available: Math.max(0, evt.seats_available - booking.tickets) }
          : evt,
      ),
    )
    setSelectedEvent(null)
    setBookingSuccess(
      `Booking confirmed! Reserved ${booking.tickets} ticket(s) for ${booking.event.name} (${formatPaise(booking.total_price)}).`,
    )
  }

  return (
    <div className="app-shell">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <section
          ref={heroRef}
          className="marquee-hero mb-6 flex flex-col justify-between gap-6 rounded-2xl p-6 sm:flex-row sm:items-end sm:p-8"
        >
          <div className="max-w-2xl">
            <h1 data-hero-animate className="marquee-headline">
              Upcoming Events
            </h1>
            <p
              data-hero-animate
              className="mt-2 text-sm sm:text-base"
              style={{ color: 'var(--color-ink-2)' }}
            >
              Tonight on the marquee: live concerts, conferences, sports, and theatre ready for instant booking.
            </p>
          </div>
          <div
            data-hero-animate
            className="ticket-date-stamp shrink-0 rounded-xl px-4 py-3 text-left sm:text-right"
          >
            <span
              className="font-display block text-3xl font-extrabold leading-none tabular-nums"
              style={{ color: 'var(--color-gold)' }}
            >
              {loading ? '--' : events.length}
            </span>
            <span className="mt-1 block text-xs font-medium" style={{ color: 'var(--color-ink-2)' }}>
              Shows on bill
            </span>
          </div>
        </section>

        <section className="surface-panel mb-8 rounded-2xl p-5">
          <form onSubmit={handleSearchSubmit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="filter-name" className="field-label">
                Search name
              </label>
              <input
                id="filter-name"
                type="text"
                value={filters.name}
                onChange={(e) => handleFilterChange('name', e.target.value)}
                placeholder="Rock, Summit"
                className="field-input mt-1"
              />
            </div>

            <div>
              <label htmlFor="filter-venue" className="field-label">
                Venue
              </label>
              <input
                id="filter-venue"
                type="text"
                value={filters.venue}
                onChange={(e) => handleFilterChange('venue', e.target.value)}
                placeholder="City or hall"
                className="field-input mt-1"
              />
            </div>

            <div>
              <label htmlFor="filter-category" className="field-label">
                Category
              </label>
              <select
                id="filter-category"
                value={filters.category}
                onChange={(e) => handleFilterChange('category', e.target.value)}
                className="field-input mt-1 capitalize"
              >
                <option value="">All categories</option>
                {EVENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="filter-min-price" className="field-label">
                  Min price (₹)
                </label>
                <input
                  id="filter-min-price"
                  type="text"
                  inputMode="decimal"
                  value={filters.min_price}
                  onChange={(e) => handleFilterChange('min_price', e.target.value)}
                  placeholder="0"
                  className="field-input mt-1 tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="filter-max-price" className="field-label">
                  Max price (₹)
                </label>
                <input
                  id="filter-max-price"
                  type="text"
                  inputMode="decimal"
                  value={filters.max_price}
                  onChange={(e) => handleFilterChange('max_price', e.target.value)}
                  placeholder="5000"
                  className="field-input mt-1 tabular-nums"
                />
              </div>
            </div>

            <div>
              <label htmlFor="filter-start-date" className="field-label">
                From date
              </label>
              <input
                id="filter-start-date"
                type="date"
                value={filters.start_date}
                onChange={(e) => handleFilterChange('start_date', e.target.value)}
                className="field-input mt-1 tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="filter-end-date" className="field-label">
                To date
              </label>
              <input
                id="filter-end-date"
                type="date"
                value={filters.end_date}
                onChange={(e) => handleFilterChange('end_date', e.target.value)}
                className="field-input mt-1 tabular-nums"
              />
            </div>

            <div className="flex items-end gap-2 sm:col-span-2">
              <button
                type="submit"
                onPointerDown={(e) => pressButtonFeedback(e.currentTarget, true)}
                onPointerUp={(e) => pressButtonFeedback(e.currentTarget, false)}
                onPointerLeave={(e) => pressButtonFeedback(e.currentTarget, false)}
                className="btn-primary rounded-lg px-5 py-2 text-sm font-semibold"
              >
                Search
              </button>
              <button
                type="button"
                onClick={handleReset}
                onPointerDown={(e) => pressButtonFeedback(e.currentTarget, true)}
                onPointerUp={(e) => pressButtonFeedback(e.currentTarget, false)}
                onPointerLeave={(e) => pressButtonFeedback(e.currentTarget, false)}
                className="btn-secondary rounded-lg px-4 py-2 text-sm font-medium"
              >
                Reset
              </button>
            </div>
          </form>
        </section>

        {bookingSuccess && (
          <div
            role="status"
            className="alert-success mb-6 flex flex-wrap items-center justify-between gap-2"
          >
            <span>{bookingSuccess}</span>
            <Link to="/bookings" className="font-semibold underline">
              View My Bookings
            </Link>
          </div>
        )}

        {error && (
          <div role="alert" className="alert-error mb-6">
            {error}
          </div>
        )}

        {loading ? (
          <EventSkeletonGrid />
        ) : events.length === 0 ? (
          <div
            className="rounded-2xl border border-dashed px-6 py-12 text-center"
            style={{
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            <TicketIcon className="mx-auto h-8 w-8" />
            <p className="font-display mt-3 text-xl font-bold" style={{ color: 'var(--color-ink)' }}>
              No upcoming events found
            </p>
            <p className="mt-1 text-sm" style={{ color: 'var(--color-ink-2)' }}>
              Adjust your search filters or reset them to browse everything on the marquee.
            </p>
            <button
              type="button"
              onClick={handleReset}
              onPointerDown={(e) => pressButtonFeedback(e.currentTarget, true)}
              onPointerUp={(e) => pressButtonFeedback(e.currentTarget, false)}
              onPointerLeave={(e) => pressButtonFeedback(e.currentTarget, false)}
              className="btn-secondary mt-4 inline-flex items-center rounded-lg px-4 py-2 text-sm font-medium"
            >
              Show all upcoming events
            </button>
          </div>
        ) : (
          <section ref={gridRef} className="events-grid">
            {events.map((evt) => {
              const isSoldOut = evt.seats_available <= 0
              const hasStarted = new Date(evt.date_time) <= new Date()
              const bookDisabled = isSoldOut || hasStarted
              const buttonLabel = isSoldOut
                ? 'Book (Sold out)'
                : hasStarted
                  ? 'Book (Started)'
                  : 'Book'

              return (
                <EventCard key={evt.id} event={evt}>
                  <button
                    type="button"
                    disabled={bookDisabled}
                    onClick={() => setSelectedEvent(evt)}
                    onPointerDown={(e) => pressButtonFeedback(e.currentTarget, true)}
                    onPointerUp={(e) => pressButtonFeedback(e.currentTarget, false)}
                    onPointerLeave={(e) => pressButtonFeedback(e.currentTarget, false)}
                    className="btn-primary w-full rounded-lg px-4 py-2 text-sm font-semibold"
                  >
                    {buttonLabel}
                  </button>
                </EventCard>
              )
            })}
          </section>
        )}
      </main>

      {selectedEvent && (
        <BookTicketModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onBooked={handleBooked}
        />
      )}
    </div>
  )
}
