import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../App'
import { AuthProvider } from '../context/AuthContext'

const BOOKABLE_EVENTS = [
  {
    id: 1,
    event_code: 'OPEN-1',
    name: 'Open Concert',
    venue: 'City Hall',
    category: 'concert',
    date_time: '2099-08-01T19:00:00Z',
    ticket_price: 50000,
    seats_available: 3,
    created_at: '2026-12-12T10:00:00Z',
  },
  {
    id: 2,
    event_code: 'FULL-2',
    name: 'Sold Out Show',
    venue: 'Arena B',
    category: 'sports',
    date_time: '2099-08-05T19:00:00Z',
    ticket_price: 80000,
    seats_available: 0,
    created_at: '2026-12-12T10:00:00Z',
  },
  {
    id: 3,
    event_code: 'PAST-3',
    name: 'Started Event',
    venue: 'Old Theatre',
    category: 'theatre',
    date_time: '2020-01-01T10:00:00Z',
    ticket_price: 40000,
    seats_available: 15,
    created_at: '2026-12-12T10:00:00Z',
  },
]

function renderDashboard() {
  localStorage.setItem('auth_token', 'valid-jwt')
  localStorage.setItem(
    'auth_user',
    JSON.stringify({ id: 5, name: 'Alice', email: 'alice@example.com', role: 'user' }),
  )
  return render(
    <MemoryRouter initialEntries={['/']}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('Ticket booking controls and limits', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  afterEach(() => {
    localStorage.clear()
  })

  it('disables Book button when event is sold out or already started', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify(BOOKABLE_EVENTS), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    renderDashboard()

    expect(await screen.findByText('Open Concert')).toBeInTheDocument()
    expect(screen.getByText('Only 3 left')).toBeInTheDocument()
    expect(screen.getByText('Sold out')).toBeInTheDocument()
    expect(screen.getByText('Event started')).toBeInTheDocument()
    const bookButtons = screen.getAllByRole('button', { name: /book/i })
    expect(bookButtons).toHaveLength(3)
    expect(bookButtons[0]).toBeEnabled()
    expect(bookButtons[1]).toBeDisabled()
    expect(bookButtons[2]).toBeDisabled()
  })

  it('enforces max ticket limit and books selected tickets cleanly', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify([BOOKABLE_EVENTS[0]]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 99,
            user_id: 5,
            event_id: 1,
            tickets: 2,
            total_price: 100000,
            booked_at: '2026-12-12T15:00:00Z',
            status: 'confirmed',
            event: {
              id: 1,
              event_code: 'OPEN-1',
              name: 'Open Concert',
              venue: 'City Hall',
              category: 'concert',
              date_time: '2099-08-01T19:00:00Z',
              ticket_price: 50000,
            },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        ),
      )

    const user = userEvent.setup()
    renderDashboard()

    await user.click(await screen.findByRole('button', { name: /book/i }))

    const ticketInput = screen.getByLabelText(/number of tickets/i)
    expect(ticketInput).toHaveAttribute('min', '1')
    expect(ticketInput).toHaveAttribute('max', '3')

    await user.clear(ticketInput)
    await user.type(ticketInput, '4')
    await user.click(screen.getByRole('button', { name: /confirm booking/i }))
    expect(screen.getByText(/cannot exceed 3 available seats/i)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await user.clear(ticketInput)
    await user.type(ticketInput, '2')
    expect(screen.getByText('₹1,000.00')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /confirm booking/i }))

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2)
    })
    expect(String(fetchMock.mock.calls[1][0])).toContain('/api/events/1/book')
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ tickets: 2 })
    expect(await screen.findByText(/only 1 left/i)).toBeInTheDocument()
    expect(screen.getByText(/booking confirmed/i)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /ticket issued/i })).toBeInTheDocument()
    expect(screen.getByText(/remaining seats: 1/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /done/i }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows skeleton cards while loading, focuses modal input, and closes on Escape', async () => {
    let resolveEvents
    vi.spyOn(globalThis, 'fetch').mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveEvents = resolve
        }),
    )

    const user = userEvent.setup()
    renderDashboard()

    const loadingStatus = screen.getByRole('status', { name: /loading upcoming events/i })
    expect(loadingStatus.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0)

    resolveEvents(
      new Response(JSON.stringify([BOOKABLE_EVENTS[0]]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    const bookBtn = await screen.findByRole('button', { name: /book/i })
    await user.click(bookBtn)

    const ticketInput = screen.getByLabelText(/number of tickets/i)
    expect(ticketInput).toHaveFocus()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(bookBtn).toHaveFocus()
  })
})
