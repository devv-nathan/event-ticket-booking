import { useRef } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthCardLayout } from './components/AuthCardLayout'
import { ColdStartNotice } from './components/ColdStartNotice'
import { CustomCursor } from './components/CustomCursor'
import { AdminRoute, GuestOnlyRoute, ProtectedRoute } from './components/RouteGuards'
import { AuthProvider } from './context/AuthContext'
import { AdminPage } from './pages/AdminPage'
import { EventsPage } from './pages/EventsPage'
import { LoginPage } from './pages/LoginPage'
import { MyBookingsPage } from './pages/MyBookingsPage'
import { RegisterPage } from './pages/RegisterPage'
import { gsap, shouldAnimate, useGSAP } from './utils/motion'

const AUTH_PATHS = new Set(['/login', '/register'])

function RouteTransition({ children }) {
  const location = useLocation()
  const contentRef = useRef(null)
  const prevPathRef = useRef(location.pathname)

  useGSAP(
    () => {
      const nextPath = location.pathname
      const prevPath = prevPathRef.current
      prevPathRef.current = nextPath

      if (!shouldAnimate() || !contentRef.current) return
      if (AUTH_PATHS.has(prevPath) && AUTH_PATHS.has(nextPath)) return

      gsap.fromTo(
        contentRef.current,
        { opacity: 0, y: 8 },
        {
          opacity: 1,
          y: 0,
          duration: 0.24,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        },
      )
    },
    { scope: contentRef, dependencies: [location.pathname] },
  )

  return <div ref={contentRef}>{children}</div>
}

export function AppRoutes() {
  return (
    <>
      <CustomCursor />
      <ColdStartNotice />
      <RouteTransition>
        <Routes>
          <Route
            element={
              <GuestOnlyRoute>
                <AuthCardLayout />
              </GuestOnlyRoute>
            }
          >
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <EventsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bookings"
            element={
              <ProtectedRoute>
                <MyBookingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminPage />
              </AdminRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </RouteTransition>
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}
