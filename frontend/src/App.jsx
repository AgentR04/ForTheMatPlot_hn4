import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext.jsx'
import { LanguageProvider } from './context/LanguageContext.jsx'
import { NotificationsReadProvider } from './context/NotificationsReadContext.jsx'
import { AssistantProvider } from './context/AssistantContext.jsx'
import AppLayout  from './components/layout/AppLayout.jsx'
import RoleGuard  from './components/layout/RoleGuard.jsx'

import Landing   from './pages/Landing.jsx'
import Login     from './pages/Login.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Batches   from './pages/Batches.jsx'
import Anomalies from './pages/Anomalies.jsx'
import Carbon    from './pages/Carbon.jsx'
import EPR       from './pages/EPR.jsx'
import Passport  from './pages/Passport.jsx'
import Passports from './pages/Passports.jsx'
import Scan      from './pages/Scan.jsx'
import Tasks     from './pages/Tasks.jsx'
import Verify    from './pages/Verify.jsx'
import Network   from './pages/Network.jsx'
import Community from './pages/Community.jsx'
import Marketplace from './pages/Marketplace.jsx'

import PrivacyPolicy from './pages/PrivacyPolicy.jsx'
import TermsOfUse    from './pages/TermsOfUse.jsx'
import DataPolicy    from './pages/DataPolicy.jsx'
import Contact       from './pages/Contact.jsx'

/**
 * Router structure:
 *
 *   Public routes (no shell):
 *     /          → Landing page
 *     /login     → Login / role selector
 *     /passport/:id → Public material passport (no auth required)
 *
 *   Authenticated layout route (AppLayout as parent):
 *     AppLayout renders <Outlet> — all children share the sidebar + topbar.
 *     Each child is wrapped in <RoleGuard allowedRoles={[...]}>  which either
 *     renders the page or shows an "Access Restricted" screen within the shell.
 *
 *     /dashboard     → manager only
 *     /batches       → manager only
 *     /anomalies     → manager only
 *     /carbon        → manager only
 *     /epr           → manager + brand
 *     /tasks         → worker only
 *     /scan/:bin_id  → worker only
 *     /verify        → brand only
 *     /passports     → manager + brand (list → /passport/:id)
 *
 *   In-app batch assistant (manager + brand): FAB + sidebar open the same panel
 *   (AssistantDock); state lives in AssistantProvider.
 */
const router = createBrowserRouter([
  // ── Public (no shell) ──────────────────────────────────────────
  { path: '/',             element: <Landing /> },
  { path: '/login',        element: <Login /> },
  { path: '/passport/:id', element: <Passport /> },
  { path: '/privacy-policy', element: <PrivacyPolicy /> },
  { path: '/terms-of-use',   element: <TermsOfUse /> },
  { path: '/data-policy',    element: <DataPolicy /> },
  { path: '/contact',        element: <Contact /> },

  // ── Authenticated — AppLayout provides sidebar + topbar ────────
  {
    element: <AppLayout />,
    children: [
      // Manager only
      {
        path: '/dashboard',
        element: (
          <RoleGuard allowedRoles={['manager', 'partner']}>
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
      {
        path: '/network',
        element: (
          <RoleGuard allowedRoles={['manager', 'partner']}>
            <Network />
          </RoleGuard>
        ),
      },
      {
        path: '/community',
        element: (
          <RoleGuard allowedRoles={['manager', 'partner']}>
            <Community />
          </RoleGuard>
        ),
      },
      {
        path: '/marketplace',
        element: (
          <RoleGuard allowedRoles={['manager', 'partner', 'brand']}>
            <Marketplace />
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
      {
        path: '/passports',
        element: (
          <RoleGuard allowedRoles={['manager', 'brand']}>
            <Passports />
          </RoleGuard>
        ),
      },

      // Worker only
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

      // Brand only
      {
        path: '/verify',
        element: (
          <RoleGuard allowedRoles={['brand']}>
            <Verify />
          </RoleGuard>
        ),
      },
    ],
  },

  // Fallback
  { path: '*', element: <Navigate to="/" replace /> },
])

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <NotificationsReadProvider>
          <AssistantProvider>
            <RouterProvider router={router} />
          </AssistantProvider>
        </NotificationsReadProvider>
      </AuthProvider>
    </LanguageProvider>
  )
}
