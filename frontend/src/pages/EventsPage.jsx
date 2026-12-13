import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookTicketModal } from '../components/BookTicketModal'
import { EventCard } from '../components/EventCard'
import { TicketIcon } from '../components/Icons'
import { Navbar } from '../components/Navbar'
import { EventSkeletonGrid } from '../components/Skeletons'
import { TearableTicketGraphic } from '../components/TearableTicketGraphic'
import { useAuth } from '../context/AuthContext'
import { EVENT_CATEGORIES } from '../utils/categories'
import {
  Flip,
  gsap,
  pressButtonFeedback,
  ScrollTrigger,
  shouldAnimate,
  splitHeadlineReveal,
  useGSAP,
  useMagneticPrimaryButtons,
} from '../utils/motion'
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
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [bookingSuccess, setBookingSuccess] = useState('')
  const [selectedEvent, setSelectedEvent] = useState(null)

  const pageRef = useRef(null)
  const heroRef = useRef(null)
  const headlineRef = useRef(null)
  const gridRef = useRef(null)
  const flipStateRef = useRef(null)
  const initialRevealedRef = useRef(false)

  useGSAP(
    () => {
      if (!shouldAnimate()) return undefined
      const split = splitHeadlineReveal(headlineRef.current)
      gsap.from('[data-hero-item]', {
        y: 16,
        opacity: 0,
        duration: 0.48,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      })
      return () => split?.revert?.()
    },
    { scope: heroRef },
  )

  useGSAP(
    () => {
      if (!shouldAnimate() || loading || !gridRef.current) return undefined

      if (flipStateRef.current) {
        const pendingFlip = flipStateRef.current
        flipStateRef.current = null
        Flip.from(pendingFlip, {
          duration: 0.44,
          ease: 'power2.out',
          stagger: 0.04,
          simple: true,
          targets: '[data-flip-card]',
          onEnter: (els) =>
            gsap.fromTo(
              els,
              { opacity: 0, scale: 0.94, y: 12 },
              { opacity: 1, scale: 1, y: 0, duration: 0.35, clearProps: 'transform,opacity' },
            ),
          onLeave: (els) => gsap.to(els, { opacity: 0, scale: 0.94, duration: 0.18 }),
        })
        ScrollTrigger.refresh()
        return undefined
      }

      const cards = gridRef.current.querySelectorAll('[data-flip-card]')
      if (!cards.length) return undefined

      if (!initialRevealedRef.current) {
        initialRevealedRef.current = true
        gsap.set(cards, { opacity: 0, y: 24, scale: 0.97 })
        ScrollTrigger.batch(cards, {
          start: 'top 95%',
          once: true,
          refreshPriority: 1,
          onEnter: (batch) => {
            gsap.to(batch, {
              opacity: 1,
              y: 0,
              scale: 1,
              duration: 0.48,
              stagger: 0.07,
              ease: 'power3.out',
              overwrite: 'auto',
              clearProps: 'transform,opacity',
            })
          },
        })
        ScrollTrigger.refresh()
      }
      return undefined
    },
    { scope: gridRef, dependencies: [events, loading] },
  )

  useMagneticPrimaryButtons(pageRef, [events, loading])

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

  function captureGridFlipState() {
    if (!shouldAnimate() || !gridRef.current) return
    const cards = gridRef.current.querySelectorAll('[data-flip-card]')
    if (cards.length) {
      flipStateRef.current = Flip.getState(cards)
    }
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
      captureGridFlipState()
      await loadAllEvents()
      return
    }

    captureGridFlipState()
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
    captureGridFlipState()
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
    setBookingSuccess(
      `Booking confirmed! Reserved ${booking.tickets} ticket(s) for ${booking.event.name} (${formatPaise(booking.total_price)}).`,
    )
  }

  const activeFilterCount = Object.values(filters).filter((val) => String(val).trim() !== '').length
  const eventCountLabel = loading
    ? 'Loading events'
    : `${events.length} upcoming ${events.length === 1 ? 'event' : 'events'}`

  return (
    <div ref={pageRef} className="app-shell">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 pb-10 pt-5 sm:px-6">
        <section
          ref={heroRef}
          className="hero-stage mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl px-6 py-5"
        >
          <div className="min-w-0">
            <h1 ref={headlineRef} className="hero-headline">
              Upcoming Events
            </h1>
            <p
              data-hero-item
              className="mt-1.5 text-sm sm:text-base"
              style={{ color: 'var(--color-ink-2)' }}
            >
              Book tickets to concerts, conferences, sports and theatre.
            </p>
          </div>

          <div data-hero-item className="flex items-center gap-4">
            <div
              className="ticket-date-stamp shrink-0 rounded-xl px-4 py-2.5 text-sm font-semibold tabular-nums"
              style={{ color: 'var(--color-gold)' }}
            >
              {eventCountLabel}
            </div>
            <TearableTicketGraphic variant="compact" />
          </div>
        </section>

        <section className="surface-panel mb-6 rounded-2xl p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => setFiltersOpen((prev) => !prev)}
              onPointerDown={(e) => pressButtonFeedback(e.currentTarget, true)}
              onPointerUp={(e) => pressButtonFeedback(e.currentTarget, false)}
              onPointerLeave={(e) => pressButtonFeedback(e.currentTarget, false)}
              aria-expanded={filtersOpen}
              aria-controls="events-filter-panel"
              className="btn-secondary inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold"
            >
              <span>{filtersOpen ? 'Hide filters' : 'Filters'}</span>
              {activeFilterCount > 0 && (
                <span
                  className="tabular-nums rounded-full px-2 py-0.5 text-xs font-bold"
                  style={{
                    backgroundColor: 'var(--color-accent)',
                    color: 'var(--color-accent-ink)',
                  }}
                >
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          <form
            id="events-filter-panel"
            onSubmit={handleSearchSubmit}
            className={
              filtersOpen
                ? 'mt-3 grid gap-3 sm:grid-cols-2 lg:mt-0 lg:flex lg:items-end lg:gap-2'
                : 'hidden lg:flex lg:items-end lg:gap-2'
            }
          >
            <div className="lg:min-w-[120px] lg:flex-[1.2]">
              <label htmlFor="filter-name" className="field-label text-xs">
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

            <div className="lg:min-w-[105px] lg:flex-1">
              <label htmlFor="filter-venue" className="field-label text-xs">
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

            <div className="lg:w-32 lg:shrink-0">
              <label htmlFor="filter-category" className="field-label text-xs">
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

            <div className="grid grid-cols-2 gap-1.5 lg:w-36 lg:shrink-0">
              <div>
                <label htmlFor="filter-min-price" className="field-label text-xs">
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
                <label htmlFor="filter-max-price" className="field-label text-xs">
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

            <div className="grid grid-cols-2 gap-1.5 lg:w-[252px] lg:shrink-0">
              <div>
                <label htmlFor="filter-start-date" className="field-label text-xs">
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
                <label htmlFor="filter-end-date" className="field-label text-xs">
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
            </div>

            <div className="flex items-end gap-1.5 sm:col-span-2 lg:shrink-0">
              <button
                type="submit"
                onPointerDown={(e) => pressButtonFeedback(e.currentTarget, true)}
                onPointerUp={(e) => pressButtonFeedback(e.currentTarget, false)}
                onPointerLeave={(e) => pressButtonFeedback(e.currentTarget, false)}
                className="btn-primary rounded-lg px-4 py-2 text-sm font-semibold"
              >
                Search
              </button>
              <button
                type="button"
                onClick={handleReset}
                onPointerDown={(e) => pressButtonFeedback(e.currentTarget, true)}
                onPointerUp={(e) => pressButtonFeedback(e.currentTarget, false)}
                onPointerLeave={(e) => pressButtonFeedback(e.currentTarget, false)}
                className="btn-secondary rounded-lg px-3.5 py-2 text-sm font-medium"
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
              Adjust your search filters or reset them to see all upcoming events.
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
