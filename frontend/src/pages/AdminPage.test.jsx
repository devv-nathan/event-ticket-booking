import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../App'
import { AuthProvider } from '../context/AuthContext'

const ADMIN_EVENT = {
  id: 1,
  event_code: 'CONF-1',
  name: 'Dev Summit',
  venue: 'Convention Hall',
  category: 'conference',
  date_time: '2099-10-15T10:00:00Z',
  ticket_price: 199900,
  seats_available: 100,
  created_at: '2026-12-12T10:00:00Z',
}

function renderAdminConsole() {
  localStorage.setItem('auth_token', 'admin-jwt')
  localStorage.setItem(
    'auth_user',
    JSON.stringify({ id: 1, name: 'Admin', email: 'admin@example.com', role: 'admin' }),
  )
  return render(
    <MemoryRouter initialEntries={['/admin']}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('Admin Console event and seat management', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  afterEach(() => {
    localStorage.clear()
  })

  it('creates an event converting typed price string to integer paise and datetime-local to UTC ISO', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 10,
            event_code: 'JAZZ-99',
            name: 'Late Jazz',
            venue: 'Club Blue',
            category: 'concert',
            date_time: new Date('2099-05-01T18:30').toISOString(),
            ticket_price: 1999,
            seats_available: 50,
            created_at: '2026-12-12T12:00:00Z',
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        ),
      )

    const user = userEvent.setup()
    renderAdminConsole()

    expect(await screen.findByRole('heading', { name: /admin console/i })).toBeInTheDocument()

    await user.type(screen.getByLabelText(/event code/i), 'jazz-99')
    await user.type(screen.getByLabelText(/^event name$/i), 'Late Jazz')
    await user.type(screen.getByLabelText(/venue/i), 'Club Blue')
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert')
    await user.type(screen.getByLabelText(/date and time/i), '2099-05-01T18:30')
    await user.type(screen.getByLabelText(/ticket price/i), '19.999')
    await user.type(screen.getByLabelText(/initial seats/i), '50')
    await user.click(screen.getByRole('button', { name: /create event/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/2 decimal places/i)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    const priceInput = screen.getByLabelText(/ticket price/i)
    await user.clear(priceInput)
    await user.type(priceInput, '19.99')
    await user.click(screen.getByRole('button', { name: /create event/i }))

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2)
    })
    const sentBody = JSON.parse(fetchMock.mock.calls[1][1].body)
    expect(sentBody).toEqual({
      event_code: 'jazz-99',
      name: 'Late Jazz',
      venue: 'Club Blue',
      category: 'concert',
      date_time: new Date('2099-05-01T18:30').toISOString(),
      ticket_price: 1999,
      seats_available: 50,
    })
    expect(await screen.findByText('Late Jazz')).toBeInTheDocument()
  })

  it('edits an event without exposing seats_available in the edit form', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify([ADMIN_EVENT]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ...ADMIN_EVENT, name: 'Dev Summit Pro', ticket_price: 250000 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )

    const user = userEvent.setup()
    renderAdminConsole()

    await user.click(await screen.findByRole('button', { name: /edit/i }))

    const editForm = screen.getByRole('form', { name: /edit event/i })
    expect(within(editForm).queryByLabelText(/seats/i)).not.toBeInTheDocument()

    const nameInput = within(editForm).getByLabelText(/event name/i)
    const priceInput = within(editForm).getByLabelText(/ticket price/i)
    await user.clear(nameInput)
    await user.type(nameInput, 'Dev Summit Pro')
    await user.clear(priceInput)
    await user.type(priceInput, '2500')
    await user.click(within(editForm).getByRole('button', { name: /save changes/i }))

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2)
    })
    const putBody = JSON.parse(fetchMock.mock.calls[1][1].body)
    expect(putBody.seats_available).toBeUndefined()
    expect(putBody.name).toBe('Dev Summit Pro')
    expect(putBody.ticket_price).toBe(250000)
    expect(await screen.findByText('Dev Summit Pro')).toBeInTheDocument()
  })

  it('adds seats and surfaces 409 error when deleting an event with bookings', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify([ADMIN_EVENT]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ...ADMIN_EVENT, seats_available: 150 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ detail: 'Cannot delete an event with existing bookings' }),
          { status: 409, headers: { 'Content-Type': 'application/json' } },
        ),
      )

    const user = userEvent.setup()
    renderAdminConsole()

    expect(await screen.findByText('Dev Summit')).toBeInTheDocument()

    await user.type(screen.getByLabelText(/add seats for conf-1/i), '50')
    await user.click(screen.getByRole('button', { name: /add seats/i }))

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2)
    })
    expect(String(fetchMock.mock.calls[1][0])).toContain('/api/events/1/add-seats')
    expect(await screen.findByText(/150 seats available/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /delete/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/existing bookings/i)
    expect(screen.getByText('Dev Summit')).toBeInTheDocument()
  })

  it('disables add-seats and delete buttons while requests are in flight', async () => {
    let resolveAddSeats
    let resolveDelete
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify([ADMIN_EVENT]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveAddSeats = resolve
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveDelete = resolve
          }),
      )

    const user = userEvent.setup()
    renderAdminConsole()

    expect(await screen.findByText('Dev Summit')).toBeInTheDocument()

    await user.type(screen.getByLabelText(/add seats for conf-1/i), '10')
    const addSeatsBtn = screen.getByRole('button', { name: /add seats/i })
    await user.click(addSeatsBtn)
    expect(addSeatsBtn).toBeDisabled()

    resolveAddSeats(
      new Response(JSON.stringify({ ...ADMIN_EVENT, seats_available: 110 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    expect(await screen.findByText(/110 seats available/i)).toBeInTheDocument()

    const deleteBtn = screen.getByRole('button', { name: /delete/i })
    await user.click(deleteBtn)
    expect(deleteBtn).toBeDisabled()

    resolveDelete(new Response(null, { status: 204 }))
    await waitFor(() => {
      expect(screen.queryByText('Dev Summit')).not.toBeInTheDocument()
    })
  })
})
