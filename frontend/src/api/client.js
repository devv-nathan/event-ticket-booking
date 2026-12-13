const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8000'
const SLOW_REQUEST_DELAY_MS = 4000

let activeRequests = 0
let slowTimer = null
let isSlowActive = false
const slowListeners = new Set()

function notifySlowListeners(nextState) {
  if (isSlowActive === nextState) return
  isSlowActive = nextState
  slowListeners.forEach((listener) => listener(nextState))
}

export function subscribeSlowRequests(listener) {
  slowListeners.add(listener)
  listener(isSlowActive)
  return () => {
    slowListeners.delete(listener)
  }
}

function beginRequestTracking() {
  activeRequests += 1
  if (activeRequests === 1 && !slowTimer) {
    slowTimer = setTimeout(() => {
      slowTimer = null
      if (activeRequests > 0) {
        notifySlowListeners(true)
      }
    }, SLOW_REQUEST_DELAY_MS)
  }
}

function endRequestTracking() {
  activeRequests = Math.max(0, activeRequests - 1)
  if (activeRequests === 0) {
    if (slowTimer) {
      clearTimeout(slowTimer)
      slowTimer = null
    }
    notifySlowListeners(false)
  }
}

export function getApiBaseUrl() {
  return (import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL).replace(/\/$/, '')
}

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

function extractErrorMessage(data, fallback) {
  if (!data || typeof data !== 'object') return fallback
  if (typeof data.detail === 'string') return data.detail
  if (Array.isArray(data.detail) && data.detail.length > 0) {
    return data.detail
      .map((item) => {
        const loc = Array.isArray(item.loc) ? item.loc[item.loc.length - 1] : ''
        return loc ? `${loc}: ${item.msg}` : item.msg
      })
      .join('; ')
  }
  return fallback
}

/**
 * Centralized JSON fetch wrapper attaching Bearer JWT, tracking >4s cold starts,
 * and signing out on expired/invalid 401 responses.
 */
export async function apiRequest(
  path,
  { method = 'GET', body = undefined, token = null, onUnauthorized = null } = {},
) {
  const headers = {}
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  beginRequestTracking()
  try {
    const response = await fetch(`${getApiBaseUrl()}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })

    if (response.status === 204) {
      return null
    }

    let data = null
    const text = await response.text()
    if (text) {
      try {
        data = JSON.parse(text)
      } catch {
        data = null
      }
    }

    if (!response.ok) {
      if (response.status === 401 && token && typeof onUnauthorized === 'function') {
        onUnauthorized()
      }
      const message = extractErrorMessage(data, `Request failed (${response.status})`)
      throw new ApiError(message, response.status, data)
    }

    return data
  } finally {
    endRequestTracking()
  }
}
