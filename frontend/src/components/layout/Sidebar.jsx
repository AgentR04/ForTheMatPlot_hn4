import { NavLink, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  LayoutDashboard, Package, AlertTriangle, Leaf, FileText,
  LogOut, ClipboardList, QrCode, ShieldCheck, MessageSquare,
  ChevronLeft, ChevronRight, Sun, Moon, Truck, Users, ShoppingBag
} from 'lucide-react'

import clsx from 'clsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { useAssistant } from '../../context/AssistantContext.jsx'
import { useNotificationsRead } from '../../context/NotificationsReadContext.jsx'
import { useTheme } from '../../context/ThemeContext.jsx'
import { flaggedBatches } from '../../data/batches.js'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { fieldWorkerCopy } from '../../i18n/fieldWorkerCopy.js'

const ROLE_BADGE = {
  manager: { bg: 'var(--teal-dim)', color: 'var(--teal-light)', label: 'Plant Manager' },
  worker:  { bg: 'var(--amber-dim)', color: 'var(--amber)', label: 'Field Worker' },
  brand:   { bg: 'rgba(99, 102, 241, 0.10)', color: '#818CF8', label: 'Brand / Regulator' },
  partner: { bg: 'rgba(16, 185, 129, 0.10)', color: '#10B981', label: 'Verified Partner' },
}

const MANAGER_NAV = [
  { to: '/community', label: 'Community', icon: Users },
  { to: '/marketplace', label: 'Marketplace', icon: ShoppingBag },
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/network',   label: 'Network',  icon: Truck },
  { to: '/batches',   label: 'Batches', icon: Package },
  { to: '/anomalies', label: 'Anomalies', icon: AlertTriangle, hasRedDot: true },
  { to: '/carbon',    label: 'Carbon', icon: Leaf },
  { to: '/epr',       label: 'EPR Export', icon: FileText },
  { divider: true },
  { to: '/passports', label: 'Passports', icon: QrCode },
  { assistant: true, label: 'Assistant', icon: MessageSquare },
]

const WORKER_NAV = [
  { to: '/tasks',        label: 'My Tasks', icon: ClipboardList },
  { to: '/scan/BIN-042', label: 'Scan Bin', icon: QrCode },
]

const BRAND_NAV = [
  { to: '/verify', label: 'Verification', icon: ShieldCheck },
  { to: '/epr',    label: 'EPR Report',   icon: FileText },
  { to: '/marketplace', label: 'Marketplace', icon: ShoppingBag },
  { assistant: true, label: 'Assistant', icon: MessageSquare },
]

const PARTNER_NAV = [
  { to: '/community', label: 'Community', icon: Users },
  { to: '/marketplace', label: 'Marketplace', icon: ShoppingBag },
  { to: '/passports', label: 'Passports', icon: QrCode },
]

const NAV_BY_ROLE = { manager: MANAGER_NAV, worker: WORKER_NAV, brand: BRAND_NAV, partner: PARTNER_NAV }

export default function Sidebar({ collapsed, onToggle }) {
  const { user, role, logout } = useAuth()
  const { openAssistant } = useAssistant()
  const { resetReadState } = useNotificationsRead()
  const { theme, toggleTheme, isDark } = useTheme()
  const { lang } = useLanguage()
  const c = fieldWorkerCopy[lang] ?? fieldWorkerCopy.en
  const navigate = useNavigate()

  const nav = NAV_BY_ROLE[role] ?? []
  const badge = role === 'worker' ? { ...ROLE_BADGE[role], label: c.workerRoleBadgeLabel } : ROLE_BADGE[role]
  const anomalyCount = flaggedBatches.length
  const displayName = role === 'worker' && user?.email === 'worker@circulens.app'
    ? (c.demoWorkerName ?? user?.name)
    : user?.name

  const ui =
    role === 'worker'
      ? c
      : {
          signOutLabel: 'Sign out',
          lightModeLabel: 'Light mode',
          darkModeLabel: 'Dark mode',
          expandSidebarLabel: 'Expand sidebar',
          collapseSidebarLabel: 'Collapse sidebar',
          collapseLabel: 'Collapse',
        }

  const handleLogout = () => {
    if (role) resetReadState(role)
    logout()
    navigate('/')
  }

  return (
    <motion.aside
      initial={{ x: -20, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
      className="fixed top-0 left-0 h-screen flex flex-col z-30 select-none overflow-hidden"
      style={{
        width: collapsed ? 64 : 240,
        background: 'var(--surface)',
        borderRight: '1px solid var(--border)',
        boxShadow: 'var(--shadow-sm)',
        transition: 'width 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
      }}
    >
      {/* Logo */}
      <div
        className={clsx(
          'flex items-center shrink-0',
          collapsed ? 'justify-center py-5' : 'px-5 pt-6 pb-4',
        )}
        style={{ borderBottom: '1px solid var(--border)' }}
      >
        {collapsed ? (
          <div
            className="flex items-center justify-center rounded-xl"
            style={{ width: 36, height: 36, background: 'var(--teal)', boxShadow: 'var(--shadow-teal)' }}
          >
            <span style={{ color: '#fff', fontSize: 14, fontWeight: 900, fontFamily: 'var(--font-mono)' }}>C</span>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div
              className="flex items-center justify-center rounded-xl shrink-0"
              style={{ width: 36, height: 36, background: 'var(--teal)', boxShadow: 'var(--shadow-teal)' }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M12 2L2 7l10 5 10-5-10-5z" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M2 17l10 5 10-5" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M2 12l10 5 10-5" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <div>
              <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)', fontSize: 15, fontWeight: 700, letterSpacing: '-0.3px' }}>
                CIRCULENS
              </span>
              <p style={{ color: 'var(--text-muted)', fontSize: 9, marginTop: 1, fontFamily: 'var(--font-mono)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                {role === 'worker' ? c.traceabilityLabel : 'Traceability'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Role badge */}
      {!collapsed && badge && (
        <div className="px-5 pt-4 pb-2">
          <div className="inline-flex items-center rounded-full px-3 py-1" style={{ background: badge.bg }}>
            <span style={{ color: badge.color, fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', fontFamily: 'var(--font-mono)' }}>
              {badge.label}
            </span>
          </div>
          {user?.name && (
            <p className="mt-1.5 truncate" style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
              {displayName}
            </p>
          )}
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 px-2 py-2 overflow-y-auto">
        {nav.map((item, i) => {
          if (item.divider) {
            return (
              <div key={`divider-${i}`} className={clsx('my-2.5', collapsed ? 'mx-2' : 'mx-3')} style={{ height: 1, background: 'var(--border)' }} />
            )
          }

          const { to, label, icon: Icon, hasRedDot, external, assistant } = item
          const showDot = hasRedDot && anomalyCount > 0

          if (assistant) {
            return (
              <button
                key="assistant-nav"
                type="button"
                onClick={() => openAssistant()}
                title={collapsed ? label : undefined}
                className={clsx(
                  'flex w-full items-center rounded-xl mb-0.5 transition-all text-left',
                  collapsed ? 'justify-center w-10 h-10 mx-auto' : 'gap-3 px-3 py-2.5',
                )}
                style={{ color: 'var(--text-secondary)', background: 'none', border: 'none', cursor: 'pointer' }}
              >
                <span className="relative shrink-0">
                  <Icon size={18} strokeWidth={1.6} />
                </span>
                {!collapsed && <span className="text-sm">{label}</span>}
              </button>
            )
          }

          const iconEl = (
            <span className="relative shrink-0">
              <Icon size={18} strokeWidth={1.6} />
              {showDot && (
                <span className="absolute -top-1 -right-1 rounded-full" style={{ width: 6, height: 6, background: 'var(--danger)' }} />
              )}
            </span>
          )

          if (external) {
            return (
              <a
                key={to}
                href={to}
                target="_blank"
                rel="noopener noreferrer"
                title={
                  role === 'worker'
                    ? (to === '/tasks' ? c.tasksNavTooltip : c.scanNavTooltip)
                    : collapsed
                      ? label
                      : undefined
                }
                className={clsx(
                  'flex items-center rounded-xl mb-0.5 transition-all',
                  collapsed ? 'justify-center w-10 h-10 mx-auto' : 'gap-3 px-3 py-2.5',
                )}
                style={{ color: 'var(--text-secondary)', textDecoration: 'none' }}
              >
                {iconEl}
                {!collapsed && (
                  <span className="text-sm">
                    {role === 'worker'
                      ? (to === '/tasks' ? c.tasksTabLabelLong : c.scanTabLabelLong)
                      : label}
                  </span>
                )}
              </a>
            )
          }

          return (
            <NavLink
              key={to}
              to={to}
              title={
                role === 'worker'
                  ? (to === '/tasks' ? c.tasksNavTooltip : c.scanNavTooltip)
                  : collapsed
                    ? label
                    : undefined
              }
              className={({ isActive }) =>
                clsx(
                  'flex items-center rounded-xl mb-0.5 transition-all relative',
                  collapsed ? 'justify-center w-10 h-10 mx-auto' : 'gap-3 px-3 py-2.5',
                )
              }
              style={({ isActive }) => ({
                color: isActive ? 'var(--teal-light)' : 'var(--text-secondary)',
                background: isActive ? 'var(--teal-dim)' : undefined,
                fontWeight: isActive ? 500 : 400,
              })}
            >
              {iconEl}
              {!collapsed && (
                <span className="text-sm">
                  {role === 'worker'
                    ? (to === '/tasks' ? c.tasksTabLabelLong : c.scanTabLabelLong)
                    : label}
                </span>
              )}
              {!collapsed && showDot && (
                <span
                  className="ml-auto px-1.5 py-0.5 rounded-full text-xs font-semibold"
                  style={{ background: 'var(--danger-dim)', color: 'var(--danger)', fontFamily: 'var(--font-mono)', fontSize: 10 }}
                >
                  {anomalyCount}
                </span>
              )}
            </NavLink>
          )
        })}
      </nav>

      {/* Bottom section */}
      <div className="shrink-0" style={{ borderTop: '1px solid var(--border)' }}>
        {/* Theme toggle — Field Worker uses Topbar theme control to avoid duplicate UI */}
        {role !== 'worker' && (
          <div className={clsx('px-2 pt-2', collapsed && 'flex justify-center')}>
            <button
              onClick={toggleTheme}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className={clsx(
                'flex items-center rounded-xl transition-all',
                collapsed ? 'justify-center w-10 h-10' : 'gap-3 px-3 py-2 w-full',
              )}
              style={{ color: 'var(--text-secondary)', background: 'none', border: 'none', cursor: 'pointer' }}
            >
              {isDark ? <Sun size={16} strokeWidth={1.6} /> : <Moon size={16} strokeWidth={1.6} />}
              {!collapsed && <span className="text-sm">{isDark ? ui.lightModeLabel : ui.darkModeLabel}</span>}
            </button>
          </div>
        )}

        {/* User info */}
        {!collapsed && user && (
          <div className="flex items-center gap-3 px-4 py-3">
            <div
              className="shrink-0 flex items-center justify-center rounded-full"
              style={{ width: 32, height: 32, background: 'var(--teal-dim)', border: '1px solid var(--border)' }}
            >
              <span style={{ color: 'var(--teal-light)', fontSize: 11, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                {user.avatar}
              </span>
            </div>
            <div className="min-w-0">
              <p className="truncate" style={{ color: 'var(--text-primary)', fontSize: 12, fontWeight: 600 }}>{displayName}</p>
              <p className="truncate" style={{ color: 'var(--text-muted)', fontSize: 11 }}>{user.email}</p>
            </div>
          </div>
        )}

        {/* Logout + collapse */}
        <div className={clsx('px-2 pb-1', collapsed && 'flex justify-center')}>
          <button
            onClick={handleLogout}
            title={collapsed ? ui.signOutLabel : undefined}
            className={clsx(
              'flex items-center rounded-xl transition-all',
              collapsed ? 'justify-center w-10 h-10' : 'gap-3 px-3 py-2 w-full',
            )}
            style={{ color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer' }}
          >
            <LogOut size={15} strokeWidth={1.6} />
            {!collapsed && <span className="text-sm">{ui.signOutLabel}</span>}
          </button>
        </div>

        <div className={clsx('px-2 pb-4', collapsed && 'flex justify-center')}>
          <button
            onClick={onToggle}
            title={collapsed ? ui.expandSidebarLabel : ui.collapseSidebarLabel}
            className={clsx(
              'flex items-center rounded-xl transition-all',
              collapsed ? 'justify-center w-10 h-10' : 'gap-2 px-3 py-2 w-full',
            )}
            style={{ color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer' }}
          >
            {collapsed ? <ChevronRight size={15} strokeWidth={1.6} /> : (
              <>
                <ChevronLeft size={15} strokeWidth={1.6} />
                <span className="text-xs">{ui.collapseLabel}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </motion.aside>
  )
}
