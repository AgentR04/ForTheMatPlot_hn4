import { useState } from 'react'
import { Outlet, useLocation, Navigate, NavLink } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard, Package, AlertTriangle, Leaf, FileText,
  ClipboardList, QrCode, ShieldCheck, Users
} from 'lucide-react'

import clsx from 'clsx'
import Sidebar from './Sidebar.jsx'
import Topbar from './Topbar.jsx'
import AssistantDock from '../features/AssistantDock.jsx'
import ConversationInterface from '../features/ConversationInterface.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { ASSISTANT_ROLES } from '../../context/AssistantContext.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { fieldWorkerCopy } from '../../i18n/fieldWorkerCopy.js'

const BOTTOM_TABS = {
  manager: [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Overview' },
    { to: '/batches',   icon: Package,         label: 'Batches' },
    { to: '/anomalies', icon: AlertTriangle,    label: 'Anomalies' },
    { to: '/carbon',    icon: Leaf,             label: 'Carbon' },
  ],
  worker: [
    { to: '/tasks',        icon: ClipboardList, label: 'Tasks' },
    { to: '/scan/BIN-042', icon: QrCode,        label: 'Scan' },
  ],
  brand: [
    { to: '/verify', icon: ShieldCheck, label: 'Verify' },
    { to: '/epr',    icon: FileText,    label: 'EPR' },
  ],
  partner: [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Overview' },
    { to: '/network',   icon: Package,         label: 'Network' },
    { to: '/community', icon: Users,           label: 'Community' },
  ],

}

export default function AppLayout() {
  const { user, role } = useAuth()
  const { lang } = useLanguage()
  const fw = fieldWorkerCopy[lang] ?? fieldWorkerCopy.en
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(false)

  if (!user) {
    return <Navigate to="/login" replace />
  }

  const tabs = BOTTOM_TABS[role] ?? []

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      {/* Desktop sidebar */}
      <div className="hidden md:block">
        <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />
      </div>

      {/* Main content */}
      <div
        className={clsx(
          'flex flex-col min-h-screen',
          !collapsed ? 'md:ml-[240px]' : 'md:ml-16',
        )}
        style={{ transition: 'margin-left 0.3s cubic-bezier(0.4, 0, 0.2, 1)' }}
      >
        <Topbar />

        <main className="flex-1 pb-16 md:pb-0 overflow-x-hidden relative z-0">
          <AnimatePresence mode="wait">
            <Outlet key={location.pathname} />
          </AnimatePresence>
        </main>
      </div>

      {/* Assistant FAB */}
      {role && ASSISTANT_ROLES.includes(role) && <AssistantDock />}

      {/* NLP Conversation Interface */}
      <ConversationInterface />

      {tabs.length > 0 && (
        <nav
          className="fixed bottom-0 left-0 right-0 flex md:hidden z-40 glass-panel"
          style={{ borderTop: '1px solid var(--border)' }}
        >
          {tabs.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              title={
                role === 'worker'
                  ? (to === '/tasks' ? fw.tasksNavTooltip : fw.scanNavTooltip)
                  : undefined
              }
              className="flex-1 flex flex-col items-center justify-center py-2.5 gap-1 transition-colors"
              style={({ isActive }) => ({
                color: isActive ? 'var(--teal-light)' : 'var(--text-muted)',
                background: isActive ? 'var(--teal-dim)' : 'transparent',
              })}
            >
              <Icon size={20} strokeWidth={1.6} />
              <span style={{ fontSize: 9, fontFamily: 'var(--font-mono)', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                {role === 'worker'
                  ? (to === '/tasks' ? (fw.tasksTabLabelShort ?? fw.tasksTabLabelLong) : (fw.scanTabLabelShort ?? fw.scanTabLabelLong))
                  : label}
              </span>
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  )
}
