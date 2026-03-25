import { useState, useRef, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Bell, ChevronDown, LogOut, User, Sun, Moon } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import { useTheme } from '../../context/ThemeContext.jsx'
import { flaggedBatches } from '../../data/batches.js'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { fieldWorkerCopy } from '../../i18n/fieldWorkerCopy.js'

const ROUTE_TITLES = {
  '/dashboard': 'Operations Overview',
  '/batches':   'Batch Management',
  '/anomalies': 'Anomaly Review',
  '/carbon':    'Carbon Impact',
  '/epr':       'EPR Compliance',
  '/tasks':     'My Tasks',
  '/verify':    'Verification Portal',
}

export default function Topbar() {
  const { user, logout, role } = useAuth()
  const { isDark, toggleTheme } = useTheme()
  const location = useLocation()
  const navigate = useNavigate()
  const { lang, setLang } = useLanguage()
  const fw = fieldWorkerCopy[lang] ?? fieldWorkerCopy.en
  const displayName = role === 'worker' && user?.email === 'worker@circulens.app'
    ? (fw.demoWorkerName ?? user?.name)
    : user?.name

  const [bellOpen, setBellOpen]     = useState(false)
  const [avatarOpen, setAvatarOpen] = useState(false)

  const bellRef   = useRef(null)
  const avatarRef = useRef(null)

  const pageTitle = role === 'worker'
    ? (location.pathname.startsWith('/scan/') ? fw.scanTitle : fw.myTasksTitle)
    : (location.pathname.startsWith('/scan/')
      ? 'Scan Collection Point'
      : (ROUTE_TITLES[location.pathname] ?? 'CIRCULENS'))

  const alerts = flaggedBatches.slice(0, 3)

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
      className="sticky top-0 z-20 flex items-center justify-between shrink-0 px-6 glass-panel"
      style={{ height: 60 }}
    >
      {/* Left — page title */}
      <h1 style={{ color: 'var(--text-primary)', fontSize: 15, fontWeight: 600, margin: 0, letterSpacing: '-0.2px' }}>
        {pageTitle}
      </h1>

      {/* Right — controls */}
      <div className="flex items-center gap-2">

        {/* Live indicator */}
        <div className="hidden sm:flex items-center gap-1.5 mr-2">
          <span className="live-dot" />
          <span style={{ color: 'var(--teal-light)', fontSize: 10, fontFamily: 'var(--font-mono)', fontWeight: 600, letterSpacing: '0.08em' }}>
            {role === 'worker' ? fw.liveLabel : 'LIVE'}
          </span>
        </div>

        {/* Theme toggle */}
        <button
          onClick={toggleTheme}
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="p-2 rounded-xl transition-colors"
          style={{ color: 'var(--text-secondary)', background: 'none', border: 'none', cursor: 'pointer' }}
        >
          {isDark ? <Sun size={17} strokeWidth={1.6} /> : <Moon size={17} strokeWidth={1.6} />}
        </button>

        {/* Language toggle (Field Worker demo only) */}
        {role === 'worker' && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              border: '1px solid var(--border)',
              borderRadius: 12,
              overflow: 'hidden',
              background: 'var(--glass)',
            }}
          >
            {['en', 'hi', 'mr'].map((l) => {
              const active = l === lang
              const label = (fieldWorkerCopy[l]?.languageName ?? l).toString()
              return (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  aria-pressed={active}
                  title={`Language: ${label}`}
                  style={{
                    padding: '8px 10px',
                    border: 'none',
                    background: active ? 'var(--teal-dim)' : 'transparent',
                    color: active ? 'var(--teal-light)' : 'var(--text-muted)',
                    cursor: 'pointer',
                    fontFamily: 'var(--font-mono)',
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: '0.03em',
                  }}
                >
                  {label === 'हिंदी' ? 'हिं' : label === 'मराठी' ? 'मर' : 'EN'}
                </button>
              )
            })}
          </div>
        )}

        {/* Notification bell */}
        <div className="relative" ref={bellRef}>
          <button
            onClick={() => { setBellOpen(o => !o); setAvatarOpen(false) }}
            className="relative p-2 rounded-xl transition-colors"
            style={{ color: 'var(--text-secondary)', background: 'none', border: 'none', cursor: 'pointer' }}
            aria-label={role === 'worker' ? 'Notifications' : 'Notifications'}
          >
            <Bell size={17} strokeWidth={1.6} />
            {alerts.length > 0 && (
              <span
                className="absolute top-1 right-1 flex items-center justify-center rounded-full font-bold text-white"
                style={{ width: 15, height: 15, background: 'var(--danger)', fontSize: 8, fontFamily: 'var(--font-mono)' }}
              >
                {alerts.length}
              </span>
            )}
          </button>

          {bellOpen && (
            <div
              className="absolute right-0 top-full mt-2 rounded-2xl overflow-hidden"
              style={{ width: 300, background: 'var(--card)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-lg)', zIndex: 50 }}
            >
              <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: '1px solid var(--border)' }}>
                <span style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600 }}>
                  {role === 'worker' ? fw.anomalyAlertsTitle : 'Anomaly Alerts'}
                </span>
                <span className="px-2 py-0.5 rounded-full text-xs font-semibold" style={{ background: 'var(--danger-dim)', color: 'var(--danger)', fontFamily: 'var(--font-mono)' }}>
                  {alerts.length} open
                </span>
              </div>

              {alerts.length === 0 ? (
                <p className="px-4 py-4 text-center" style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                  {role === 'worker' ? fw.noOpenAnomalies : 'No open anomalies'}
                </p>
              ) : (
                alerts.map((b) => (
                  <button
                    key={b.batch_id}
                    onClick={() => { navigate('/anomalies'); setBellOpen(false) }}
                    className="w-full text-left px-4 py-3 transition-colors"
                    style={{ borderBottom: '1px solid var(--border)', background: 'none', border: 'none', borderBottom: '1px solid var(--border)', cursor: 'pointer' }}
                  >
                    <p style={{ color: 'var(--text-primary)', fontSize: 12, fontFamily: 'var(--font-mono)', fontWeight: 500, marginBottom: 2 }}>{b.batch_id}</p>
                    <p style={{ color: 'var(--amber)', fontSize: 11 }}>{b.anomaly_reason?.replace(/_/g, ' ')}</p>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Avatar dropdown */}
        <div className="relative" ref={avatarRef}>
          <button
            onClick={() => { setAvatarOpen(o => !o); setBellOpen(false) }}
            className="flex items-center gap-2 px-2 py-1.5 rounded-xl transition-colors"
            style={{ background: 'none', border: 'none', cursor: 'pointer' }}
            aria-label="User menu"
          >
            <div
              className="flex items-center justify-center rounded-full shrink-0"
              style={{ width: 30, height: 30, background: 'var(--teal-dim)', border: '1px solid var(--border)' }}
            >
              <span style={{ color: 'var(--teal-light)', fontSize: 11, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                {user?.avatar ?? '?'}
              </span>
            </div>
            <ChevronDown size={13} strokeWidth={2} style={{ color: 'var(--text-muted)' }} />
          </button>

          {avatarOpen && (
            <div
              className="absolute right-0 top-full mt-2 rounded-2xl overflow-hidden"
              style={{ width: 200, background: 'var(--card)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-lg)', zIndex: 50 }}
            >
              <div className="px-4 py-3" style={{ borderBottom: '1px solid var(--border)' }}>
                <p style={{ color: 'var(--text-primary)', fontSize: 12, fontWeight: 600, marginBottom: 1 }}>{displayName}</p>
                <p className="truncate" style={{ color: 'var(--text-muted)', fontSize: 11 }}>{user?.email}</p>
              </div>

              <button
                className="flex items-center gap-2.5 w-full px-4 py-2.5 text-sm transition-colors"
                style={{ color: 'var(--text-secondary)', background: 'none', border: 'none', cursor: 'pointer' }}
              >
                <User size={13} strokeWidth={1.6} />
                {role === 'worker' ? fw.myProfileLabel : 'My Profile'}
              </button>

              <button
                onClick={handleLogout}
                className="flex items-center gap-2.5 w-full px-4 py-2.5 text-sm transition-colors"
                style={{ color: 'var(--danger)', borderTop: '1px solid var(--border)', background: 'none', border: 'none', borderTop: '1px solid var(--border)', cursor: 'pointer' }}
              >
                <LogOut size={13} strokeWidth={1.6} />
                {role === 'worker' ? fw.signOutLabel : 'Sign Out'}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
