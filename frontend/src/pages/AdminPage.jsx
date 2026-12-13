import { useCallback, useEffect, useState } from 'react'
import { Spinner } from '../components/Icons'
import { Navbar } from '../components/Navbar'
import { EventSkeletonGrid } from '../components/Skeletons'
import { useAuth } from '../context/AuthContext'
import { EVENT_CATEGORIES } from '../utils/categories'
import { formatDateTime, localInputToUtcIso, utcIsoToLocalInput } from '../utils/date'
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
        <label
          htmlFor={`${idPrefix}-event-code`}
          className="block text-sm font-medium text-slate-700"
        >
          Event code
        </label>
        <input
          id={`${idPrefix}-event-code`}
          type="text"
          required
          value={form.event_code}
          onChange={(e) => onChange('event_code', e.target.value)}
          placeholder="CONF-2026"
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-name`} className="block text-sm font-medium text-slate-700">
          Event name
        </label>
        <input
          id={`${idPrefix}-name`}
          type="text"
          required
          value={form.name}
          onChange={(e) => onChange('name', e.target.value)}
          placeholder="Tech Summit"
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-venue`} className="block text-sm font-medium text-slate-700">
          Venue
        </label>
        <input
          id={`${idPrefix}-venue`}
          type="text"
          required
          value={form.venue}
          onChange={(e) => onChange('venue', e.target.value)}
          placeholder="Main Convention Hall"
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-category`} className="block text-sm font-medium text-slate-700">
          Category
        </label>
        <select
          id={`${idPrefix}-category`}
          value={form.category}
          onChange={(e) => onChange('category', e.target.value)}
          className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm capitalize focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
        >
          {EVENT_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-datetime`} className="block text-sm font-medium text-slate-700">
          Date and time
        </label>
        <input
          id={`${idPrefix}-datetime`}
          type="datetime-local"
          required
          value={form.date_time}
          onChange={(e) => onChange('date_time', e.target.value)}
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-price`} className="block text-sm font-medium text-slate-700">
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
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
        />
      </div>

      {includeSeats && (
        <div>
          <label htmlFor={`${idPrefix}-seats`} className="block text-sm font-medium text-slate-700">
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
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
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
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <section className="mb-8">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Admin Console</h1>
          <p className="mt-1 text-sm text-slate-600">
            Create upcoming events, update event details, add seat inventory, or remove unbooked events.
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

        <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="mb-4 text-lg font-bold text-slate-900">Create New Event</h2>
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
              className="btn-transition inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {creating && <Spinner className="h-4 w-4" />}
              <span>{creating ? 'Creating...' : 'Create event'}</span>
            </button>
          </form>
        </section>

        {editingEventId !== null && editForm && (
          <section className="mb-8 rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Edit Event</h2>
              <button
                type="button"
                onClick={() => {
                  setEditingEventId(null)
                  setEditForm(null)
                }}
                className="text-sm font-medium text-slate-600 hover:text-slate-900"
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
                className="btn-transition inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savingEdit && <Spinner className="h-4 w-4" />}
                <span>{savingEdit ? 'Saving...' : 'Save changes'}</span>
              </button>
            </form>
          </section>
        )}

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-slate-900">Manage Upcoming Events</h2>
          {loading ? (
            <EventSkeletonGrid count={3} />
          ) : events.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-10 text-center text-sm text-slate-500">
              No upcoming events yet. Create one above.
            </div>
          ) : (
            events.map((evt) => (
              <article
                key={evt.id}
                className="card-interactive flex flex-col justify-between gap-4 rounded-2xl p-5 shadow-xs lg:flex-row lg:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-indigo-600">
                      {evt.event_code}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-700">
                      {evt.category}
                    </span>
                  </div>
                  <h3 className="mt-1 text-lg font-bold text-slate-900">{evt.name}</h3>
                  <p className="text-sm text-slate-600">
                    {evt.venue} • {formatDateTime(evt.date_time)}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-800">
                    {formatPaise(evt.ticket_price)} • {evt.seats_available} seats available
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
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
                      className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={addingSeatsId === evt.id}
                      className="btn-transition inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {addingSeatsId === evt.id && <Spinner className="h-3.5 w-3.5" />}
                      <span>{addingSeatsId === evt.id ? 'Adding...' : 'Add seats'}</span>
                    </button>
                  </form>

                  <button
                    type="button"
                    onClick={() => startEditing(evt)}
                    className="btn-transition rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    disabled={deletingId === evt.id}
                    onClick={() => handleDelete(evt)}
                    className="btn-transition inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {deletingId === evt.id && <Spinner className="h-3.5 w-3.5" />}
                    <span>{deletingId === evt.id ? 'Deleting...' : 'Delete'}</span>
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      </main>
    </div>
  )
}
