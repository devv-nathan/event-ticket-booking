import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { apiRequest } from '../api/client'

const TOKEN_STORAGE_KEY = 'auth_token'
const USER_STORAGE_KEY = 'auth_user'

const AuthContext = createContext(null)

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY))
  const [user, setUser] = useState(() => readStoredUser())

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
    localStorage.removeItem(USER_STORAGE_KEY)
    setToken(null)
    setUser(null)
  }, [])

  const login = useCallback(async (email, password) => {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    })
    localStorage.setItem(TOKEN_STORAGE_KEY, data.access_token)
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(data.user))
    setToken(data.access_token)
    setUser(data.user)
    return data
  }, [])

  const register = useCallback(async (name, email, password) => {
    return apiRequest('/api/auth/register', {
      method: 'POST',
      body: { name, email, password },
    })
  }, [])

  const authorizedRequest = useCallback(
    (path, options = {}) => {
      return apiRequest(path, {
        ...options,
        token,
        onUnauthorized: logout,
      })
    },
    [token, logout],
  )

  const value = useMemo(
    () => ({
      token,
      user,
      isAuthenticated: Boolean(token && user),
      isAdmin: user?.role === 'admin',
      login,
      register,
      logout,
      authorizedRequest,
    }),
    [token, user, login, register, logout, authorizedRequest],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider')
  }
  return ctx
}
