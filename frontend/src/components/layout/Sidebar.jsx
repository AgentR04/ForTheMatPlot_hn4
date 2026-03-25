import { NavLink, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  LayoutDashboard,
  Layers,
  AlertTriangle,
  Leaf,
  FileCheck,
  LogOut,
  CheckSquare,
  ScanLine,
  ShieldCheck,
} from 'lucide-react'
import clsx from 'clsx'
import { useAuth } from '../../context/AuthContext.jsx'

const managerNav = [
  { to: '/dashboard', label: 'Dashboard',  icon: LayoutDashboard },
  { to: '/batches',   label: 'Batches',    icon: Layers },
  { to: '/anomalies', label: 'Anomalies',  icon: AlertTriangle },
  { to: '/carbon',    label: 'Carbon',     icon: Leaf },
  { to: '/epr',       label: 'EPR',        icon: FileCheck },
]

const workerNav = [
  { to: '/tasks',     label: 'My Tasks',   icon: CheckSquare },
  { to: '/scan/demo', label: 'Scan QR',    icon: ScanLine },
]

const brandNav = [
  { to: '/verify',    label: 'Verify',     icon: ShieldCheck },
  { to: '/epr',       label: 'EPR Report', icon: FileCheck },
]

const navByRole = { manager: managerNav, worker: workerNav, brand: brandNav }

export default function Sidebar() {
  const { user, role, logout } = useAuth()
  const navigate = useNavigate()
  const nav = navByRole[role] ?? []

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  return (
    <motion.aside
      initial={{ x: -20, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
      style={{ background: 'var(--surface)', borderRight: '1px solid var(--border)' }}
      className="fixed top-0 left-0 h-screen w-56 flex flex-col z-30 select-none"
    >
      {/* Logo */}
      <div className="px-5 pt-6 pb-4" style={{ borderBottom: '1px solid var(--border-dim)' }}>
        <span style={{ fontFamily: 'var(--font-serif)', color: 'var(--teal-light)', fontSize: 20, fontWeight: 900, letterSpacing: '-0.5px' }}>
          CIRCULENS
        </span>
        <p style={{ color: 'var(--text-muted)', fontSize: 10, marginTop: 2, fontFamily: 'var(--font-mono)' }}>
          TRACEABILITY SYSTEM
        </p>
      </div>

      {/* Role badge */}
      <div className="px-5 py-3">
        <div style={{ background: 'var(--teal-dim)', borderRadius: 6, padding: '6px 10px', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <span style={{ color: 'var(--teal-light)', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', fontFamily: 'var(--font-mono)' }}>
            {role}
          </span>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: 12, marginTop: 6 }}>{user?.name}</p>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-2 overflow-y-auto">
        {nav.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              clsx(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg mb-0.5 text-sm transition-all',
                isActive
                  ? 'font-medium'
                  : 'hover:bg-white/5'
              )
            }
            style={({ isActive }) => ({
              color: isActive ? 'var(--teal-light)' : 'var(--text-secondary)',
              background: isActive ? 'var(--teal-dim)' : undefined,
            })}
          >
            <Icon size={16} strokeWidth={1.8} />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Logout */}
      <div className="px-3 pb-4" style={{ borderTop: '1px solid var(--border-dim)' }}>
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg w-full text-sm mt-3 hover:bg-white/5 transition-all"
          style={{ color: 'var(--text-muted)' }}
        >
          <LogOut size={16} strokeWidth={1.8} />
          Sign out
        </button>
      </div>
    </motion.aside>
  )
}
