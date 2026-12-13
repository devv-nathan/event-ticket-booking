import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../App'
import { AuthProvider } from '../context/AuthContext'

const SAMPLE_EVENTS = [
  {
    id: 1,
    event_code: 'ROCK-101',
    name: 'Indie Rock Night',
    venue: 'Phoenix Arena',
    category: 'concert',
    date_time: '2099-06-15T18:30:00Z',
    ticket_price: 150000,
    seats_available: 42,
    created_at: '2026-12-12T10:00:00Z',
  },
  {
    id: 2,
    event_code: 'PY-2026',
    name: 'Python Summit',
    venue: 'Tech Convention Hall',
    category: 'conference',
    date_time: '2099-07-10T09:00:00Z',
    ticket_price: 250000,
    seats_available: 120,
    created_at: '2026-12-12T10:00:00Z',
  },
]

function seedLoggedInUser() {
  localStorage.setItem('auth_token', 'valid-jwt')
  localStorage.setItem(
    'auth_user',
    JSON.stringify({ id: 5, name: 'Alice', email: 'alice@example.com', role: 'user' }),
  )
}

function renderEventsPage() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('Events dashboard and search filters', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
    seedLoggedInUser()
  })

  afterEach(() => {
    localStorage.clear()
  })

  it('displays upcoming events with formatted rupee prices and seat counts', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify(SAMPLE_EVENTS), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    const user = userEvent.setup()
    renderEventsPage()

    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument()
    expect(screen.getByText('2 upcoming events')).toBeInTheDocument()
    expect(screen.getByText('ROCK-101')).toBeInTheDocument()
    expect(screen.getByText('Phoenix Arena')).toBeInTheDocument()
    expect(screen.getByText('₹1,500.00')).toBeInTheDocument()
    expect(screen.getByText(/42 seats left/i)).toBeInTheDocument()
    expect(screen.getByText('Python Summit')).toBeInTheDocument()

    const filterToggle = screen.getByRole('button', { name: /filters/i })
    expect(filterToggle).toHaveAttribute('aria-expanded', 'false')
    await user.click(filterToggle)
    expect(filterToggle).toHaveAttribute('aria-expanded', 'true')
  })

  it('shows empty state when no events exist and error state on API failure', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    const { unmount } = renderEventsPage()
    expect(await screen.findByText(/no upcoming events found/i)).toBeInTheDocument()
    unmount()

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: 'Server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    renderEventsPage()
    expect(await screen.findByRole('alert')).toHaveTextContent(/server error/i)
  })

  it('submits search filters to /api/events/search with paise prices and resets', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify(SAMPLE_EVENTS), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([SAMPLE_EVENTS[0]]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(SAMPLE_EVENTS), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )

    const user = userEvent.setup()
    renderEventsPage()

    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument()

    await user.type(screen.getByLabelText(/search name/i), 'Rock')
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert')
    await user.type(screen.getByLabelText(/min price/i), '1000')
    await user.type(screen.getByLabelText(/max price/i), '2000')
    await user.click(screen.getByRole('button', { name: /search/i }))

    await waitFor(() => {
      const searchCallUrl = String(fetchMock.mock.calls[1][0])
      expect(searchCallUrl).toContain('/api/events/search?')
      expect(searchCallUrl).toContain('name=Rock')
      expect(searchCallUrl).toContain('category=concert')
      expect(searchCallUrl).toContain('min_price=100000')
      expect(searchCallUrl).toContain('max_price=200000')
    })
    expect(screen.queryByText('Python Summit')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /reset/i }))
    expect(await screen.findByText('Python Summit')).toBeInTheDocument()
  })
})
