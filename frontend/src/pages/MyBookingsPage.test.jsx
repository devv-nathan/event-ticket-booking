import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../App'
import { AuthProvider } from '../context/AuthContext'

const SAMPLE_BOOKINGS = [
  {
    id: 11,
    user_id: 5,
    event_id: 1,
    tickets: 2,
    total_price: 150000,
    booked_at: '2026-12-12T12:00:00Z',
    status: 'confirmed',
    event: {
      id: 1,
      event_code: 'FUT-CONF',
      name: 'Upcoming Symphony',
      venue: 'Symphony Hall',
      category: 'concert',
      date_time: '2099-09-10T18:00:00Z',
      ticket_price: 75000,
    },
  },
  {
    id: 12,
    user_id: 5,
    event_id: 2,
    tickets: 1,
    total_price: 50000,
    booked_at: '2026-12-11T12:00:00Z',
    status: 'cancelled',
    event: {
      id: 2,
      event_code: 'FUT-CANC',
      name: 'Cancelled Comedy Show',
      venue: 'Laugh Club',
      category: 'other',
      date_time: '2099-09-15T20:00:00Z',
      ticket_price: 50000,
    },
  },
  {
    id: 13,
    user_id: 5,
    event_id: 3,
    tickets: 3,
    total_price: 90000,
    booked_at: '2020-01-01T08:00:00Z',
    status: 'confirmed',
    event: {
      id: 3,
      event_code: 'PAST-CONF',
      name: 'Past Marathon',
      venue: 'City Stadium',
      category: 'sports',
      date_time: '2020-01-02T07:00:00Z',
      ticket_price: 30000,
    },
  },
]

function renderBookingsPage() {
  localStorage.setItem('auth_token', 'valid-jwt')
  localStorage.setItem(
    'auth_user',
    JSON.stringify({ id: 5, name: 'Alice', email: 'alice@example.com', role: 'user' }),
  )
  return render(
    <MemoryRouter initialEntries={['/bookings']}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('My Bookings page and cancellation rules', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  afterEach(() => {
    localStorage.clear()
  })

  it('shows Cancel button only for confirmed upcoming bookings', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify(SAMPLE_BOOKINGS), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    renderBookingsPage()

    expect(await screen.findByText('Upcoming Symphony')).toBeInTheDocument()
    expect(screen.getByText('Cancelled Comedy Show')).toBeInTheDocument()
    expect(screen.getByText('Past Marathon')).toBeInTheDocument()
    expect(screen.getByText('₹1,500.00')).toBeInTheDocument()

    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i })
    expect(cancelButtons).toHaveLength(1)
  })

  it('cancels an eligible booking and updates its status to cancelled', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify([SAMPLE_BOOKINGS[0]]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ...SAMPLE_BOOKINGS[0], status: 'cancelled' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )

    const user = userEvent.setup()
    renderBookingsPage()

    const cancelBtn = await screen.findByRole('button', { name: /cancel booking/i })
    await user.click(cancelBtn)

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2)
    })
    expect(String(fetchMock.mock.calls[1][0])).toContain('/api/bookings/11/cancel')
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument()
    expect(screen.getByText('cancelled')).toBeInTheDocument()
  })

  it('shows skeleton cards while loading My Bookings', async () => {
    let resolveBookings
    vi.spyOn(globalThis, 'fetch').mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveBookings = resolve
        }),
    )

    renderBookingsPage()

    const loadingStatus = screen.getByRole('status', { name: /loading your bookings/i })
    expect(loadingStatus.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0)

    resolveBookings(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument()
  })
})
