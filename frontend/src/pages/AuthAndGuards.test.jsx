import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../App'
import { AuthProvider } from '../context/AuthContext'

function renderAtRoute(initialRoute) {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('Auth pages and route guards', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  afterEach(() => {
    localStorage.clear()
  })

  it('redirects unauthenticated users from protected and admin routes to /login', async () => {
    renderAtRoute('/')
    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument()

    renderAtRoute('/admin')
    expect(screen.getAllByRole('heading', { name: /sign in/i }).length).toBeGreaterThan(0)
  })

  it('blocks non-admin user from /admin and allows admin user on /admin', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    localStorage.setItem('auth_token', 'user-jwt')
    localStorage.setItem(
      'auth_user',
      JSON.stringify({ id: 2, name: 'Regular User', email: 'u@example.com', role: 'user' }),
    )

    const { unmount } = renderAtRoute('/admin')
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /admin console/i })).not.toBeInTheDocument()
      expect(screen.getByRole('heading', { name: /upcoming events/i })).toBeInTheDocument()
    })
    unmount()

    localStorage.setItem('auth_token', 'admin-jwt')
    localStorage.setItem(
      'auth_user',
      JSON.stringify({ id: 1, name: 'Admin', email: 'admin@example.com', role: 'admin' }),
    )

    renderAtRoute('/admin')
    expect(await screen.findByRole('heading', { name: /admin console/i })).toBeInTheDocument()
  })

  it('logs in user, stores token and user in localStorage, and navigates to dashboard', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      if (String(url).endsWith('/api/auth/login')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              access_token: 'jwt-token-123',
              token_type: 'bearer',
              user: { id: 7, name: 'Alice', email: 'alice@example.com', role: 'user' },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        )
      }
      return Promise.resolve(
        new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
    })

    const user = userEvent.setup()
    renderAtRoute('/login')

    await user.type(screen.getByLabelText(/email/i), 'alice@example.com')
    await user.type(screen.getByLabelText(/password/i), 'StrongPass123')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => {
      expect(localStorage.getItem('auth_token')).toBe('jwt-token-123')
      expect(JSON.parse(localStorage.getItem('auth_user')).email).toBe('alice@example.com')
      expect(screen.getByRole('heading', { name: /upcoming events/i })).toBeInTheDocument()
    })
    expect(fetchMock).toHaveBeenCalled()
  })

  it('registers user and redirects to /login with success message', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({ id: 9, name: 'Bob', email: 'bob@example.com', role: 'user' }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    const user = userEvent.setup()
    renderAtRoute('/register')

    await user.type(screen.getByLabelText(/name/i), 'Bob')
    await user.type(screen.getByLabelText(/email/i), 'bob@example.com')
    await user.type(screen.getByLabelText(/password/i), 'StrongPass123')
    await user.click(screen.getByRole('button', { name: /create account/i }))

    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument()
    expect(screen.getByText(/account created/i)).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: /sign up/i }))
    expect(await screen.findByRole('heading', { name: /create your account/i })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: /log in/i }))
    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument()
  })
})
