import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookTicketModal } from '../components/BookTicketModal'
import { EventCard } from '../components/EventCard'
import { Navbar } from '../components/Navbar'
import { useAuth } from '../context/AuthContext'
import { EVENT_CATEGORIES } from '../utils/categories'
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
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <section className="mb-8">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Upcoming Events</h1>
          <p className="mt-1 text-sm text-slate-600">
            Explore live concerts, conferences, sports, and theatre events open for booking.
          </p>
        </section>

        <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <form onSubmit={handleSearchSubmit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="filter-name" className="block text-xs font-semibold uppercase text-slate-600">
                Search name
              </label>
              <input
                id="filter-name"
                type="text"
                value={filters.name}
                onChange={(e) => handleFilterChange('name', e.target.value)}
                placeholder="e.g. Rock, Summit"
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="filter-venue" className="block text-xs font-semibold uppercase text-slate-600">
                Venue
              </label>
              <input
                id="filter-venue"
                type="text"
                value={filters.venue}
                onChange={(e) => handleFilterChange('venue', e.target.value)}
                placeholder="City or hall"
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="filter-category" className="block text-xs font-semibold uppercase text-slate-600">
                Category
              </label>
              <select
                id="filter-category"
                value={filters.category}
                onChange={(e) => handleFilterChange('category', e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm capitalize focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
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
                <label htmlFor="filter-min-price" className="block text-xs font-semibold uppercase text-slate-600">
                  Min price (₹)
                </label>
                <input
                  id="filter-min-price"
                  type="text"
                  inputMode="decimal"
                  value={filters.min_price}
                  onChange={(e) => handleFilterChange('min_price', e.target.value)}
                  placeholder="0"
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="filter-max-price" className="block text-xs font-semibold uppercase text-slate-600">
                  Max price (₹)
                </label>
                <input
                  id="filter-max-price"
                  type="text"
                  inputMode="decimal"
                  value={filters.max_price}
                  onChange={(e) => handleFilterChange('max_price', e.target.value)}
                  placeholder="5000"
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="filter-start-date" className="block text-xs font-semibold uppercase text-slate-600">
                From date
              </label>
              <input
                id="filter-start-date"
                type="date"
                value={filters.start_date}
                onChange={(e) => handleFilterChange('start_date', e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="filter-end-date" className="block text-xs font-semibold uppercase text-slate-600">
                To date
              </label>
              <input
                id="filter-end-date"
                type="date"
                value={filters.end_date}
                onChange={(e) => handleFilterChange('end_date', e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
              />
            </div>

            <div className="flex items-end gap-2 sm:col-span-2">
              <button
                type="submit"
                className="btn-transition rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Search
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="btn-transition rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Reset
              </button>
            </div>
          </form>
        </section>

        {bookingSuccess && (
          <div
            role="status"
            className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
          >
            <span>{bookingSuccess}</span>
            <Link to="/bookings" className="font-semibold text-emerald-800 underline">
              View My Bookings
            </Link>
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
          <p role="status" className="py-12 text-center text-sm font-medium text-slate-500">
            Loading upcoming events...
          </p>
        ) : events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-12 text-center">
            <p className="text-base font-semibold text-slate-700">No upcoming events found</p>
            <p className="mt-1 text-sm text-slate-500">
              Try adjusting your filters or check back later for new events.
            </p>
          </div>
        ) : (
          <section className="events-grid">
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
                    className="btn-transition w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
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
