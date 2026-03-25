import { useState } from 'react'
import { Outlet, useLocation, Navigate, NavLink } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard,
  Package,
  AlertTriangle,
  Leaf,
  FileText,
  ClipboardList,
  QrCode,
  ShieldCheck,
} from 'lucide-react'
import clsx from 'clsx'
import Sidebar from './Sidebar.jsx'
import Topbar from './Topbar.jsx'
import { useAuth } from '../../context/AuthContext.jsx'

/**
 * Role-specific bottom tabs for mobile (<768px).
 * Mirrors the sidebar nav but capped at 4 items to fit small screens.
 * The sidebar is hidden on mobile — these tabs are the sole navigation.
 */
const BOTTOM_TABS = {
  manager: [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Overview' },
    { to: '/batches',   icon: Package,         label: 'Batches' },
    { to: '/anomalies', icon: AlertTriangle,    label: 'Anomalies' },
    { to: '/carbon',    icon: Leaf,             label: 'Carbon' },
  ],
  worker: [
    { to: '/tasks',        icon: ClipboardList, label: 'Tasks' },
    { to: '/scan/BIN-001', icon: QrCode,        label: 'Scan' },
  ],
  brand: [
    { to: '/verify', icon: ShieldCheck, label: 'Verify' },
    { to: '/epr',    icon: FileText,    label: 'EPR' },
  ],
}

/**
 * AppLayout — the authenticated app shell.
 *
 * Architecture:
 *   • Used as a React Router layout route (renders <Outlet /> for children).
 *   • Sidebar is fixed-position at left; main content offsets by sidebar width.
 *   • Topbar is sticky within the scrollable main column.
 *   • AnimatePresence wraps <Outlet> keyed on pathname so page transitions
 *     (enter + exit) work correctly when navigating between routes.
 *   • On mobile (<md), sidebar is hidden and a bottom tab bar replaces it.
 *
 * Collapse state lives here so the main column margin can react to it.
 * Sidebar receives collapsed + onToggle as props to avoid a separate context.
 */
export default function AppLayout() {
  const { user, role } = useAuth()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(false)

  // Auth guard at the layout level — redirects before rendering any shell chrome
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  const tabs = BOTTOM_TABS[role] ?? []

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh' }}>

      {/* ── Desktop sidebar — hidden on mobile ───────────────────── */}
      <div className="hidden md:block">
        <Sidebar
          collapsed={collapsed}
          onToggle={() => setCollapsed((c) => !c)}
        />
      </div>

      {/* ── Main content column ───────────────────────────────────── */}
      {/*
        marginLeft mirrors the sidebar width and transitions when it collapses.
        On mobile (< md) the sidebar is hidden so no offset is applied.
        pb-16 on mobile adds breathing room above the bottom tab bar.
      */}
      <div
        className={clsx(
          'flex flex-col min-h-screen',
          !collapsed ? 'md:ml-[240px]' : 'md:ml-16',
        )}
        style={{ transition: 'margin-left 0.3s cubic-bezier(0.4, 0, 0.2, 1)' }}
      >
        <Topbar />

        <main className="flex-1 pb-16 md:pb-0 overflow-x-hidden">
          {/*
            AnimatePresence mode="wait" — exit animation plays fully before
            the next page enters. Keying on pathname causes Framer Motion to
            treat each route as a distinct child, triggering enter/exit cycles.
          */}
          <AnimatePresence mode="wait">
            <Outlet key={location.pathname} />
          </AnimatePresence>
        </main>
      </div>

      {/* ── Mobile bottom tab bar — md:hidden ────────────────────── */}
      {tabs.length > 0 && (
        <nav
          className="fixed bottom-0 left-0 right-0 flex md:hidden z-40"
          style={{
            background: 'var(--surface)',
            borderTop: '1px solid var(--border)',
          }}
        >
          {tabs.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              className="flex-1 flex flex-col items-center justify-center py-2.5 gap-1 transition-colors"
              style={({ isActive }) => ({
                color: isActive ? 'var(--teal-light)' : 'var(--text-muted)',
                background: isActive ? 'rgba(10, 126, 110, 0.08)' : 'transparent',
              })}
            >
              <Icon size={20} strokeWidth={1.8} />
              <span
                style={{
                  fontSize: 9,
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 500,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                }}
              >
                {label}
              </span>
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  )
}
