import { useState, useRef, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Bell, ChevronDown, LogOut, User } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import { flaggedBatches } from '../../data/batches.js'

/**
 * Dynamic page title mapping — spec-defined labels per route.
 * Keys are exact pathnames; /scan/:bin_id is handled as a prefix check.
 */
const ROUTE_TITLES = {
  '/dashboard': 'Operations Overview',
  '/batches':   'Batch Management',
  '/anomalies': 'Anomaly Review',
  '/carbon':    'Carbon Impact',
  '/epr':       'EPR Compliance',
  '/tasks':     'My Tasks',
  '/verify':    'Verification Portal',
}

/**
 * Fixed topbar for all authenticated pages.
 * Shows dynamic route title on the left.
 * Right section: live indicator, notification bell (anomaly alerts), avatar dropdown.
 */
export default function Topbar() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const [bellOpen, setBellOpen]     = useState(false)
  const [avatarOpen, setAvatarOpen] = useState(false)

  const bellRef   = useRef(null)
  const avatarRef = useRef(null)

  // Derive human-readable page title
  const pageTitle = location.pathname.startsWith('/scan/')
    ? 'Scan Collection Point'
    : (ROUTE_TITLES[location.pathname] ?? 'CIRCULENS')

  // Max 3 anomaly alerts shown in bell dropdown
  const alerts = flaggedBatches.slice(0, 3)

  // Close dropdowns when clicking outside their refs
  useEffect(() => {
    function handleOutside(e) {
      if (bellRef.current && !bellRef.current.contains(e.target)) setBellOpen(false)
      if (avatarRef.current && !avatarRef.current.contains(e.target)) setAvatarOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  const handleLogout = () => {
    setAvatarOpen(false)
    logout()
    navigate('/')
  }

  return (
    <header
      className="sticky top-0 z-20 flex items-center justify-between shrink-0 px-6"
      style={{
        height: 60,
        background: 'rgba(15, 30, 46, 0.92)',
        backdropFilter: 'blur(14px)',
        borderBottom: '1px solid rgba(10, 126, 110, 0.1)',
      }}
    >
      {/* Left — dynamic page title */}
      <h1
        style={{
          fontFamily: 'var(--font-sans)',
          color: 'var(--text-primary)',
          fontSize: 15,
          fontWeight: 600,
          margin: 0,
          letterSpacing: '-0.2px',
        }}
      >
        {pageTitle}
      </h1>

      {/* Right — live indicator + bell + avatar */}
      <div className="flex items-center gap-3">

        {/* Live pulsing indicator */}
        <div className="hidden sm:flex items-center gap-1.5">
          <span className="live-dot" />
          <span
            style={{
              color: 'var(--teal-light)',
              fontSize: 10,
              fontFamily: 'var(--font-mono)',
              fontWeight: 600,
              letterSpacing: '0.08em',
            }}
          >
            LIVE
          </span>
        </div>

        {/* Notification bell */}
        <div className="relative" ref={bellRef}>
          <button
            onClick={() => { setBellOpen(o => !o); setAvatarOpen(false) }}
            className="relative p-2 rounded-lg hover:bg-white/5 transition-colors"
            style={{ color: 'var(--text-secondary)' }}
            aria-label="Notifications"
          >
            <Bell size={17} strokeWidth={1.8} />
            {alerts.length > 0 && (
              <span
                className="absolute top-1 right-1 flex items-center justify-center rounded-full font-bold text-white"
                style={{
                  width: 15,
                  height: 15,
                  background: 'var(--danger)',
                  fontSize: 8,
                  fontFamily: 'var(--font-mono)',
                }}
              >
                {alerts.length}
              </span>
            )}
          </button>

          {bellOpen && (
            <div
              className="absolute right-0 top-full mt-2 rounded-xl overflow-hidden"
              style={{
                width: 300,
                background: 'var(--card)',
                border: '1px solid var(--border)',
                boxShadow: 'var(--shadow-lg)',
                zIndex: 50,
              }}
            >
              <div
                className="flex items-center justify-between px-4 py-3"
                style={{ borderBottom: '1px solid var(--border-dim)' }}
              >
                <span style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600 }}>
                  Anomaly Alerts
                </span>
                <span
                  className="px-2 py-0.5 rounded text-xs font-semibold"
                  style={{
                    background: 'var(--danger-dim)',
                    color: 'var(--danger)',
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  {alerts.length} open
                </span>
              </div>

              {alerts.length === 0 ? (
                <p className="px-4 py-4 text-center" style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                  No open anomalies
                </p>
              ) : (
                alerts.map((b) => (
                  <button
                    key={b.batch_id}
                    onClick={() => { navigate('/anomalies'); setBellOpen(false) }}
                    className="w-full text-left px-4 py-3 hover:bg-white/5 transition-colors"
                    style={{ borderBottom: '1px solid var(--border-dim)' }}
                  >
                    <p
                      style={{
                        color: 'var(--text-primary)',
                        fontSize: 12,
                        fontFamily: 'var(--font-mono)',
                        fontWeight: 500,
                        marginBottom: 2,
                      }}
                    >
                      {b.batch_id}
                    </p>
                    <p style={{ color: 'var(--amber)', fontSize: 11 }}>
                      {b.anomaly_reason?.replace(/_/g, ' ')}
                    </p>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Avatar + dropdown */}
        <div className="relative" ref={avatarRef}>
          <button
            onClick={() => { setAvatarOpen(o => !o); setBellOpen(false) }}
            className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white/5 transition-colors"
            aria-label="User menu"
          >
            <div
              className="flex items-center justify-center rounded-full shrink-0"
              style={{
                width: 30,
                height: 30,
                background: 'var(--teal-dim)',
                border: '1px solid var(--border)',
              }}
            >
              <span
                style={{
                  color: 'var(--teal-light)',
                  fontSize: 11,
                  fontWeight: 700,
                  fontFamily: 'var(--font-mono)',
                }}
              >
                {user?.avatar ?? '?'}
              </span>
            </div>
            <ChevronDown
              size={13}
              strokeWidth={2}
              style={{ color: 'var(--text-muted)' }}
            />
          </button>

          {avatarOpen && (
            <div
              className="absolute right-0 top-full mt-2 rounded-xl overflow-hidden"
              style={{
                width: 192,
                background: 'var(--card)',
                border: '1px solid var(--border)',
                boxShadow: 'var(--shadow-lg)',
                zIndex: 50,
              }}
            >
              <div
                className="px-4 py-3"
                style={{ borderBottom: '1px solid var(--border-dim)' }}
              >
                <p style={{ color: 'var(--text-primary)', fontSize: 12, fontWeight: 600, marginBottom: 1 }}>
                  {user?.name}
                </p>
                <p className="truncate" style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                  {user?.email}
                </p>
              </div>

              <button
                className="flex items-center gap-2.5 w-full px-4 py-2.5 text-sm hover:bg-white/5 transition-colors"
                style={{ color: 'var(--text-secondary)' }}
              >
                <User size={13} strokeWidth={1.8} />
                My Profile
              </button>

              <button
                onClick={handleLogout}
                className="flex items-center gap-2.5 w-full px-4 py-2.5 text-sm hover:bg-red-500/10 transition-colors"
                style={{ color: 'var(--danger)', borderTop: '1px solid var(--border-dim)' }}
              >
                <LogOut size={13} strokeWidth={1.8} />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
