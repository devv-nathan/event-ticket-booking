import { act, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../App'
import { AuthProvider } from '../context/AuthContext'

describe('Cold-start waking server notice', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.setItem('auth_token', 'valid-jwt')
    localStorage.setItem(
      'auth_user',
      JSON.stringify({ id: 5, name: 'Alice', email: 'alice@example.com', role: 'user' }),
    )
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('shows waking-up notice after ~4s for slow requests and hides it once resolved', async () => {
    let resolveFetch
    vi.spyOn(globalThis, 'fetch').mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve
        }),
    )

    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>,
    )

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3900)
    })
    expect(
      screen.queryByText(/waking up the server, this can take up to a minute/i),
    ).not.toBeInTheDocument()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(200)
    })
    expect(
      screen.getByText(/waking up the server, this can take up to a minute/i),
    ).toBeInTheDocument()

    await act(async () => {
      resolveFetch(
        new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      await Promise.resolve()
    })

    expect(
      screen.queryByText(/waking up the server, this can take up to a minute/i),
    ).not.toBeInTheDocument()
  })
})
