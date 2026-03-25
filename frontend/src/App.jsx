import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext.jsx'
import RoleGuard from './components/layout/RoleGuard.jsx'

import Landing   from './pages/Landing.jsx'
import Login     from './pages/Login.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Batches   from './pages/Batches.jsx'
import Anomalies from './pages/Anomalies.jsx'
import Carbon    from './pages/Carbon.jsx'
import EPR       from './pages/EPR.jsx'
import Passport  from './pages/Passport.jsx'
import Scan      from './pages/Scan.jsx'
import Tasks     from './pages/Tasks.jsx'
import Verify    from './pages/Verify.jsx'

const router = createBrowserRouter([
  // Public routes
  { path: '/',              element: <Landing /> },
  { path: '/login',         element: <Login /> },
  { path: '/passport/:id',  element: <Passport /> },

  // Manager-only
  {
    path: '/dashboard',
    element: (
      <RoleGuard allowedRoles={['manager']}>
        <Dashboard />
      </RoleGuard>
    ),
  },
  {
    path: '/batches',
    element: (
      <RoleGuard allowedRoles={['manager']}>
        <Batches />
      </RoleGuard>
    ),
  },
  {
    path: '/anomalies',
    element: (
      <RoleGuard allowedRoles={['manager']}>
        <Anomalies />
      </RoleGuard>
    ),
  },
  {
    path: '/carbon',
    element: (
      <RoleGuard allowedRoles={['manager']}>
        <Carbon />
      </RoleGuard>
    ),
  },

  // Manager + Brand
  {
    path: '/epr',
    element: (
      <RoleGuard allowedRoles={['manager', 'brand']}>
        <EPR />
      </RoleGuard>
    ),
  },

  // Worker-only
  {
    path: '/tasks',
    element: (
      <RoleGuard allowedRoles={['worker']}>
        <Tasks />
      </RoleGuard>
    ),
  },
  {
    path: '/scan/:bin_id',
    element: (
      <RoleGuard allowedRoles={['worker']}>
        <Scan />
      </RoleGuard>
    ),
  },

  // Brand-only
  {
    path: '/verify',
    element: (
      <RoleGuard allowedRoles={['brand']}>
        <Verify />
      </RoleGuard>
    ),
  },

  // Fallback
  { path: '*', element: <Navigate to="/" replace /> },
])

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  )
}
