import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiRequest, getApiBaseUrl } from './client'

describe('API client base URL configuration', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('uses VITE_API_BASE_URL without trailing slash and attaches it to requests', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.stagepass.example.com/')
    expect(getApiBaseUrl()).toBe('https://api.stagepass.example.com')

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ status: 'ok' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    await apiRequest('/health')
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.stagepass.example.com/health')
  })
})
