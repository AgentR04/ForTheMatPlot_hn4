import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'

/**
 * Human-readable role labels — used in the access-restricted message.
 */
const ROLE_LABELS = {
  manager: 'Plant Manager',
  worker:  'Field Worker',
  brand:   'Brand / Regulator',
}

/**
 * Default home route per role — used by "Go to my dashboard" CTA.
 */
const ROLE_HOME = {
  manager: '/dashboard',
  worker:  '/tasks',
  brand:   '/verify',
}

/**
 * RoleGuard — wraps a route to enforce authentication and role restriction.
 *
 * Two distinct failure modes:
 *   1. Not authenticated → hard redirect to /login (preserves intended path)
 *   2. Wrong role → renders a full-page "Access Restricted" screen WITHIN the
 *      app shell. This is intentional: the sidebar and topbar remain visible
 *      so the user can immediately navigate to their correct section without
 *      needing to understand URL structure.
 *
 * Props:
 *   allowedRoles – string[] – roles permitted to view this route
 *   children – ReactNode – the protected page component
 */
export default function RoleGuard({ children, allowedRoles }) {
  const { user, role } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  // Case 1 — not logged in
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  // Case 2 — logged in but insufficient role
  if (allowedRoles && !allowedRoles.includes(role)) {
    const requiredLabel = allowedRoles
      .map((r) => ROLE_LABELS[r] ?? r)
      .join(' or ')

    return (
      <div className="flex flex-col items-center justify-center px-6 text-center" style={{ minHeight: '60vh' }}>
        {/* Lock icon */}
        <div
          className="flex items-center justify-center rounded-full mb-6"
          style={{
            width: 72,
            height: 72,
            background: 'var(--danger-dim)',
            border: '1px solid rgba(192, 57, 43, 0.3)',
          }}
        >
          <Lock size={30} style={{ color: 'var(--danger)' }} strokeWidth={1.8} />
        </div>

        <h2
          style={{
            color: 'var(--text-primary)',
            fontSize: 22,
            fontWeight: 700,
            marginBottom: 10,
            letterSpacing: '-0.3px',
          }}
        >
          Access Restricted
        </h2>

        <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 6, maxWidth: 380 }}>
          This section is for{' '}
          <strong style={{ color: 'var(--text-primary)' }}>{requiredLabel}</strong>{' '}
          users.
        </p>

        <p style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 28, maxWidth: 380 }}>
          Switch to a different demo account to access this view.
        </p>

        <button
          onClick={() => navigate(ROLE_HOME[role] ?? '/')}
          className="px-5 py-2.5 rounded-lg text-sm font-medium transition-all hover:opacity-90"
          style={{
            background: 'var(--teal-dim)',
            color: 'var(--teal-light)',
            border: '1px solid var(--border)',
          }}
        >
          Go to my dashboard
        </button>
      </div>
    )
  }

  return children
}
