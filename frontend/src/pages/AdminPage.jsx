import { useCallback, useEffect, useRef, useState } from 'react'
import { CalendarIcon, MapPinIcon, Spinner, TicketIcon } from '../components/Icons'
import { Navbar } from '../components/Navbar'
import { EventSkeletonGrid } from '../components/Skeletons'
import { useAuth } from '../context/AuthContext'
import { CATEGORY_BADGE_STYLES, EVENT_CATEGORIES } from '../utils/categories'
import { formatDateTime, localInputToUtcIso, utcIsoToLocalInput } from '../utils/date'
import {
  gsap,
  pressButtonFeedback,
  ScrollTrigger,
  shouldAnimate,
  splitHeadlineReveal,
  useGSAP,
  useMagneticPrimaryButtons,
} from '../utils/motion'
import { formatPaise, paiseToRupeesText, parseRupeesToPaise } from '../utils/price'

const EMPTY_CREATE_FORM = {
  event_code: '',
  name: '',
  venue: '',
  category: 'concert',
  date_time: '',
  ticket_price_text: '',
  seats_available_text: '',
}

function EventFormFields({ form, onChange, idPrefix, includeSeats }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor={`${idPrefix}-event-code`} className="field-label">
          Event code
        </label>
        <input
          id={`${idPrefix}-event-code`}
          type="text"
          required
          value={form.event_code}
          onChange={(e) => onChange('event_code', e.target.value)}
          placeholder="CONF-2026"
          className="field-input mt-1"
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-name`} className="field-label">
          Event name
        </label>
        <input
          id={`${idPrefix}-name`}
          type="text"
          required
          value={form.name}
          onChange={(e) => onChange('name', e.target.value)}
          placeholder="Tech Summit"
          className="field-input mt-1"
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-venue`} className="field-label">
          Venue
        </label>
        <input
          id={`${idPrefix}-venue`}
          type="text"
          required
          value={form.venue}
          onChange={(e) => onChange('venue', e.target.value)}
          placeholder="Main Convention Hall"
          className="field-input mt-1"
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-category`} className="field-label">
          Category
        </label>
        <select
          id={`${idPrefix}-category`}
          value={form.category}
          onChange={(e) => onChange('category', e.target.value)}
          className="field-input mt-1 capitalize"
        >
          {EVENT_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-datetime`} className="field-label">
          Date and time
        </label>
        <input
          id={`${idPrefix}-datetime`}
          type="datetime-local"
          required
          value={form.date_time}
          onChange={(e) => onChange('date_time', e.target.value)}
          className="field-input mt-1 tabular-nums"
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-price`} className="field-label">
          Ticket price (₹)
        </label>
        <input
          id={`${idPrefix}-price`}
          type="text"
          inputMode="decimal"
          required
          value={form.ticket_price_text}
          onChange={(e) => onChange('ticket_price_text', e.target.value)}
          placeholder="499.00"
          className="field-input mt-1 tabular-nums"
        />
      </div>

      {includeSeats && (
        <div>
          <label htmlFor={`${idPrefix}-seats`} className="field-label">
            Initial seats
          </label>
          <input
            id={`${idPrefix}-seats`}
            type="number"
            min={0}
            step={1}
            required
            value={form.seats_available_text}
            onChange={(e) => onChange('seats_available_text', e.target.value)}
            placeholder="100"
            className="field-input mt-1 tabular-nums"
          />
        </div>
      )}
    </div>
  )
}

export function AdminPage() {
  const { authorizedRequest } = useAuth()
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [createForm, setCreateForm] = useState(EMPTY_CREATE_FORM)
  const [creating, setCreating] = useState(false)

  const [editingEventId, setEditingEventId] = useState(null)
  const [editForm, setEditForm] = useState(null)
  const [savingEdit, setSavingEdit] = useState(false)

  const [seatInputs, setSeatInputs] = useState({})
  const [addingSeatsId, setAddingSeatsId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)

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
    { scope: listRef, dependencies: [events, loading] },
  )

  useMagneticPrimaryButtons(pageRef, [events, loading, editingEventId])

  const loadEvents = useCallback(async () => {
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
    loadEvents()
  }, [loadEvents])

  function handleCreateField(field, value) {
    setCreateForm((prev) => ({ ...prev, [field]: value }))
  }

  function handleEditField(field, value) {
    setEditForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleCreateSubmit(e) {
    e.preventDefault()
    setError('')
    setNotice('')

    let ticketPricePaise
    let dateIso
    try {
      ticketPricePaise = parseRupeesToPaise(createForm.ticket_price_text)
      dateIso = localInputToUtcIso(createForm.date_time)
    } catch (err) {
      setError(err.message)
      return
    }

    const seatsText = createForm.seats_available_text.trim()
    if (!/^\d+$/.test(seatsText)) {
      setError('Initial seats must be a non-negative whole number')
      return
    }

    setCreating(true)
    try {
      const created = await authorizedRequest('/api/events', {
        method: 'POST',
        body: {
          event_code: createForm.event_code,
          name: createForm.name,
          venue: createForm.venue,
          category: createForm.category,
          date_time: dateIso,
          ticket_price: ticketPricePaise,
          seats_available: Number(seatsText),
        },
      })
      setEvents((prev) => [...prev, created])
      setCreateForm(EMPTY_CREATE_FORM)
      setNotice(`Created event ${created.event_code}.`)
    } catch (err) {
      setError(err.message || 'Could not create event')
    } finally {
      setCreating(false)
    }
  }

  function startEditing(evt) {
    setError('')
    setNotice('')
    setEditingEventId(evt.id)
    setEditForm({
      event_code: evt.event_code,
      name: evt.name,
      venue: evt.venue,
      category: evt.category,
      date_time: utcIsoToLocalInput(evt.date_time),
      ticket_price_text: paiseToRupeesText(evt.ticket_price),
    })
  }

  async function handleEditSubmit(e) {
    e.preventDefault()
    if (!editForm || editingEventId === null) return
    setError('')
    setNotice('')

    let ticketPricePaise
    let dateIso
    try {
      ticketPricePaise = parseRupeesToPaise(editForm.ticket_price_text)
      dateIso = localInputToUtcIso(editForm.date_time)
    } catch (err) {
      setError(err.message)
      return
    }

    setSavingEdit(true)
    try {
      const updated = await authorizedRequest(`/api/events/${editingEventId}`, {
        method: 'PUT',
        body: {
          event_code: editForm.event_code,
          name: editForm.name,
          venue: editForm.venue,
          category: editForm.category,
          date_time: dateIso,
          ticket_price: ticketPricePaise,
        },
      })
      setEvents((prev) => prev.map((evt) => (evt.id === editingEventId ? updated : evt)))
      setEditingEventId(null)
      setEditForm(null)
      setNotice(`Updated event ${updated.event_code}.`)
    } catch (err) {
      setError(err.message || 'Could not update event')
    } finally {
      setSavingEdit(false)
    }
  }

  async function handleAddSeats(e, evt) {
    e.preventDefault()
    setError('')
    setNotice('')

    const rawSeats = (seatInputs[evt.id] || '').trim()
    if (!/^\d+$/.test(rawSeats) || Number(rawSeats) < 1) {
      setError('Seats to add must be a whole number of at least 1')
      return
    }

    setAddingSeatsId(evt.id)
    try {
      const updated = await authorizedRequest(`/api/events/${evt.id}/add-seats`, {
        method: 'POST',
        body: { seats: Number(rawSeats) },
      })
      setEvents((prev) => prev.map((item) => (item.id === evt.id ? updated : item)))
      setSeatInputs((prev) => ({ ...prev, [evt.id]: '' }))
      setNotice(`Added ${rawSeats} seats to ${evt.event_code}.`)
    } catch (err) {
      setError(err.message || 'Could not add seats')
    } finally {
      setAddingSeatsId(null)
    }
  }

  async function handleDelete(evt) {
    setError('')
    setNotice('')
    setDeletingId(evt.id)
    try {
      await authorizedRequest(`/api/events/${evt.id}`, { method: 'DELETE' })
      setEvents((prev) => prev.filter((item) => item.id !== evt.id))
      setNotice(`Deleted event ${evt.event_code}.`)
    } catch (err) {
      setError(err.message || 'Could not delete event')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div ref={pageRef} className="app-shell">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 pb-10 pt-5 sm:px-6">
        <section ref={heroRef} className="hero-stage mb-6 rounded-2xl px-6 py-5 sm:px-7">
          <h1 ref={headlineRef} className="hero-headline">
            Admin Console
          </h1>
          <p
            data-hero-item
            className="mt-1.5 max-w-2xl text-sm sm:text-base"
            style={{ color: 'var(--color-ink-2)' }}
          >
            Create upcoming events, update event details, add seat inventory, or remove unbooked events.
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

        <section className="surface-panel mb-8 rounded-2xl p-6">
          <h2 className="font-display mb-4 text-2xl font-bold" style={{ color: 'var(--color-ink)' }}>
            Create New Event
          </h2>
          <form noValidate onSubmit={handleCreateSubmit} className="space-y-4">
            <EventFormFields
              form={createForm}
              onChange={handleCreateField}
              idPrefix="create"
              includeSeats
            />
            <button
              type="submit"
              disabled={creating}
              onPointerDown={(e) => pressButtonFeedback(e.currentTarget, true)}
              onPointerUp={(e) => pressButtonFeedback(e.currentTarget, false)}
              onPointerLeave={(e) => pressButtonFeedback(e.currentTarget, false)}
              className="btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold"
            >
              {creating && <Spinner className="h-4 w-4" />}
              <span>{creating ? 'Creating...' : 'Create event'}</span>
            </button>
          </form>
        </section>

        {editingEventId !== null && editForm && (
          <section
            className="surface-panel mb-8 rounded-2xl p-6"
            style={{ borderColor: 'var(--color-accent-border)' }}
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--color-ink)' }}>
                Edit Event
              </h2>
              <button
                type="button"
                onClick={() => {
                  setEditingEventId(null)
                  setEditForm(null)
                }}
                onPointerDown={(e) => pressButtonFeedback(e.currentTarget, true)}
                onPointerUp={(e) => pressButtonFeedback(e.currentTarget, false)}
                onPointerLeave={(e) => pressButtonFeedback(e.currentTarget, false)}
                className="btn-secondary rounded-lg px-3 py-1.5 text-sm font-medium"
              >
                Cancel edit
              </button>
            </div>
            <form
              aria-label="Edit event"
              noValidate
              onSubmit={handleEditSubmit}
              className="space-y-4"
            >
              <EventFormFields
                form={editForm}
                onChange={handleEditField}
                idPrefix="edit"
                includeSeats={false}
              />
              <button
                type="submit"
                disabled={savingEdit}
                onPointerDown={(e) => pressButtonFeedback(e.currentTarget, true)}
                onPointerUp={(e) => pressButtonFeedback(e.currentTarget, false)}
                onPointerLeave={(e) => pressButtonFeedback(e.currentTarget, false)}
                className="btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold"
              >
                {savingEdit && <Spinner className="h-4 w-4" />}
                <span>{savingEdit ? 'Saving...' : 'Save changes'}</span>
              </button>
            </form>
          </section>
        )}

        <section ref={listRef} className="space-y-4">
          <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--color-ink)' }}>
            Manage Upcoming Events
          </h2>
          {loading ? (
            <EventSkeletonGrid count={3} />
          ) : events.length === 0 ? (
            <div
              className="rounded-2xl border border-dashed px-6 py-10 text-center"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderColor: 'var(--color-border-strong)',
              }}
            >
              <TicketIcon className="mx-auto h-7 w-7" />
              <p className="mt-2 text-sm font-medium" style={{ color: 'var(--color-ink-2)' }}>
                No upcoming events yet. Create one above to open bookings.
              </p>
            </div>
          ) : (
            events.map((evt) => {
              const badgeStyle = CATEGORY_BADGE_STYLES[evt.category] || CATEGORY_BADGE_STYLES.other
              return (
                <article
                  key={evt.id}
                  data-ticket-card
                  className="ticket-stub"
                >
                  <div className="p-5 pb-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className="rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize"
                        style={badgeStyle}
                      >
                        {evt.category}
                      </span>
                      <span className="font-mono text-xs font-semibold" style={{ color: 'var(--color-accent)' }}>
                        {evt.event_code}
                      </span>
                    </div>

                    <h3 className="font-display mt-2.5 text-2xl font-bold leading-tight" style={{ color: 'var(--color-ink)' }}>
                      {evt.name}
                    </h3>

                    <dl className="mt-2 space-y-1 text-sm" style={{ color: 'var(--color-ink-2)' }}>
                      <div className="flex items-center gap-2">
                        <MapPinIcon className="h-4 w-4 shrink-0" />
                        <dd>{evt.venue}</dd>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <CalendarIcon className="h-4 w-4 shrink-0" />
                        <dd className="tabular-nums">{formatDateTime(evt.date_time)}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="ticket-perforation" aria-hidden="true" />

                  <div className="flex flex-col justify-between gap-4 p-5 pt-4 lg:flex-row lg:items-center">
                    <div className="tabular-nums flex flex-wrap items-baseline gap-x-5 gap-y-1">
                      <span className="ticket-price">{formatPaise(evt.ticket_price)}</span>
                      <span className="text-sm font-semibold" style={{ color: 'var(--color-gold)' }}>
                        {evt.seats_available} seats available
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <form
                        noValidate
                        onSubmit={(e) => handleAddSeats(e, evt)}
                        className="flex items-center gap-2"
                      >
                        <label htmlFor={`add-seats-${evt.id}`} className="sr-only">
                          Add seats for {evt.event_code}
                        </label>
                        <input
                          id={`add-seats-${evt.id}`}
                          type="number"
                          min={1}
                          step={1}
                          value={seatInputs[evt.id] || ''}
                          onChange={(e) =>
                            setSeatInputs((prev) => ({ ...prev, [evt.id]: e.target.value }))
                          }
                          placeholder="Seats"
                          className="field-input w-24 tabular-nums"
                        />
                        <button
                          type="submit"
                          disabled={addingSeatsId === evt.id}
                          onPointerDown={(e) => pressButtonFeedback(e.currentTarget, true)}
                          onPointerUp={(e) => pressButtonFeedback(e.currentTarget, false)}
                          onPointerLeave={(e) => pressButtonFeedback(e.currentTarget, false)}
                          className="btn-secondary inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-semibold"
                        >
                          {addingSeatsId === evt.id && <Spinner className="h-3.5 w-3.5" />}
                          <span>{addingSeatsId === evt.id ? 'Adding...' : 'Add seats'}</span>
                        </button>
                      </form>

                      <button
                        type="button"
                        onClick={() => startEditing(evt)}
                        onPointerDown={(e) => pressButtonFeedback(e.currentTarget, true)}
                        onPointerUp={(e) => pressButtonFeedback(e.currentTarget, false)}
                        onPointerLeave={(e) => pressButtonFeedback(e.currentTarget, false)}
                        className="btn-secondary whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium"
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        disabled={deletingId === evt.id}
                        onClick={() => handleDelete(evt)}
                        onPointerDown={(e) => pressButtonFeedback(e.currentTarget, true)}
                        onPointerUp={(e) => pressButtonFeedback(e.currentTarget, false)}
                        onPointerLeave={(e) => pressButtonFeedback(e.currentTarget, false)}
                        className="btn-danger inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-semibold"
                      >
                        {deletingId === evt.id && <Spinner className="h-3.5 w-3.5" />}
                        <span>{deletingId === evt.id ? 'Deleting...' : 'Delete'}</span>
                      </button>
                    </div>
                  </div>
                </article>
              )
            })
          )}
        </section>
      </main>
    </div>
  )
}
