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
  const scopeRef = useRef(null)
  const contentRef = useRef(null)
  const curtainRef = useRef(null)
  const prevPathRef = useRef(location.pathname)

  useGSAP(
    () => {
      const nextPath = location.pathname
      const prevPath = prevPathRef.current
      prevPathRef.current = nextPath

      if (!shouldAnimate() || !contentRef.current || !curtainRef.current) return
      if (AUTH_PATHS.has(prevPath) && AUTH_PATHS.has(nextPath)) return

      const tl = gsap.timeline()
      tl.set(curtainRef.current, { transformOrigin: 'bottom center', scaleY: 0, opacity: 1 })
        .to(curtainRef.current, {
          scaleY: 1,
          duration: 0.16,
          ease: 'power2.inOut',
        })
        .fromTo(
          contentRef.current,
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.28, ease: 'power2.out', clearProps: 'transform,opacity' },
        )
        .set(curtainRef.current, { transformOrigin: 'top center' }, '<')
        .to(curtainRef.current, {
          scaleY: 0,
          duration: 0.26,
          ease: 'power3.inOut',
        })
    },
    { scope: scopeRef, dependencies: [location.pathname] },
  )

  return (
    <div ref={scopeRef}>
      <div ref={curtainRef} aria-hidden="true" className="route-curtain" />
      <div ref={contentRef}>{children}</div>
    </div>
  )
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
