import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'

/**
 * Wraps a route to enforce authentication and optional role restriction.
 * Redirects to /login if not authenticated, preserving the intended path.
 */
export default function RoleGuard({ children, allowedRoles }) {
  const { user, role } = useAuth()
  const location = useLocation()

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    // Redirect to the appropriate home for their role
    const roleHome = { manager: '/dashboard', worker: '/tasks', brand: '/verify' }
    return <Navigate to={roleHome[role] ?? '/login'} replace />
  }

  return children
}
