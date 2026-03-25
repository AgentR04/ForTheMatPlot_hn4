import { useState, useRef, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Bell, ChevronDown, LogOut, User, Sun, Moon, X } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import { useTheme } from '../../context/ThemeContext.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { fieldWorkerCopy } from '../../i18n/fieldWorkerCopy.js'
import { getNotificationsForRole, NOTIFICATION_TAG_META } from '../../data/notifications.js'
import { useNotificationsRead } from '../../context/NotificationsReadContext.jsx'

const ROUTE_TITLES = {
  '/dashboard': 'Operations Overview',
  '/batches':   'Batch Management',
  '/anomalies': 'Anomaly Review',
  '/carbon':    'Carbon Impact',
  '/epr':       'EPR Compliance',
  '/network':   'Network Hub',
  '/tasks':     'My Tasks',
  '/verify':    'Verification Portal',
  '/passports': 'Material passports',
}

const ROLE_LABELS = {
  manager: 'Plant Manager',
  worker:  'Field Worker',
  brand:   'Brand / Regulator',
}

export default function Topbar() {
  const { user, logout, role } = useAuth()
  const { markAsRead, markAllAsRead, isRead, resetReadState } = useNotificationsRead()
  const { isDark, toggleTheme } = useTheme()
  const location = useLocation()
  const navigate = useNavigate()
  const { lang, setLang } = useLanguage()
  const fw = fieldWorkerCopy[lang] ?? fieldWorkerCopy.en

  const displayName =
    role === 'worker' && user?.email === 'worker@circulens.app'
      ? (fw.demoWorkerName ?? user?.name)
      : user?.name

  const [bellOpen, setBellOpen] = useState(false)
  const [avatarOpen, setAvatarOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)

  const bellRef = useRef(null)
  const avatarRef = useRef(null)

  const pageTitle =
    role === 'worker'
      ? location.pathname.startsWith('/scan/')
        ? fw.scanTitle
        : fw.myTasksTitle
      : location.pathname.startsWith('/scan/')
        ? 'Scan Collection Point'
        : ROUTE_TITLES[location.pathname] ?? 'CIRCULENS'

  const notifications = getNotificationsForRole(role)
  const unreadCount = notifications.filter((n) => !isRead(role, n.id)).length
  const readCount = notifications.filter((n) => isRead(role, n.id)).length

  const notifCopy = (key) => {
    if (role === 'worker') return fw[key] ?? key
    if (key === 'markAllNotificationsReadLabel') return 'Mark all read'
    if (key === 'resetNotificationsReadLabel') return 'Mark all unread'
    if (key === 'markAsReadLabel') return 'Mark read'
    return key
  }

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
    setProfileOpen(false)
    if (role) resetReadState(role)
    logout()
    navigate('/')
  }

  const openProfile = () => {
    setProfileOpen(true)
    setAvatarOpen(false)
    setBellOpen(false)
  }

  const notificationTitle =
    role === 'worker' ? fw.notificationsPanelTitle : 'Notifications'
  const emptyNotificationCopy =
    role === 'worker' ? fw.noNotifications : 'No notifications'

  return (
    <header
      className="sticky top-0 flex items-center justify-between shrink-0 px-6 glass-panel"
      style={{ height: 60, zIndex: 1200 }}
    >
      <h1 style={{ color: 'var(--text-primary)', fontSize: 15, fontWeight: 600, margin: 0, letterSpacing: '-0.2px' }}>
        {pageTitle}
      </h1>

      <div className="flex items-center gap-2">
        <div className="hidden sm:flex items-center gap-1.5 mr-2">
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
            {role === 'worker' ? fw.liveLabel : 'LIVE'}
          </span>
        </div>

        <button
          onClick={toggleTheme}
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="p-2 rounded-xl transition-colors"
          style={{ color: 'var(--text-secondary)', background: 'none', border: 'none', cursor: 'pointer' }}
        >
          {isDark ? <Sun size={17} strokeWidth={1.6} /> : <Moon size={17} strokeWidth={1.6} />}
        </button>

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

        <div className="relative" ref={bellRef}>
          <button
            onClick={() => {
              setBellOpen((o) => !o)
              setAvatarOpen(false)
            }}
            className="relative p-2 rounded-xl transition-colors"
            style={{ color: 'var(--text-secondary)', background: 'none', border: 'none', cursor: 'pointer' }}
            aria-label={notificationTitle}
            aria-expanded={bellOpen}
          >
            <Bell size={17} strokeWidth={1.6} />
            {unreadCount > 0 && (
              <span
                className="absolute top-1 right-1 flex items-center justify-center rounded-full font-bold text-white"
                style={{ width: 15, height: 15, background: 'var(--danger)', fontSize: 8, fontFamily: 'var(--font-mono)' }}
                aria-hidden
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {bellOpen && (
            <div
              className="absolute right-0 top-full mt-2 rounded-2xl overflow-hidden flex flex-col"
              style={{
                width: 340,
                maxHeight: 'min(70vh, 420px)',
                background: 'var(--card)',
                border: '1px solid var(--border)',
                boxShadow: 'var(--shadow-lg)',
                zIndex: 1300,
              }}
              role="dialog"
              aria-label={notificationTitle}
            >
              <div className="flex items-center justify-between gap-2 px-3 py-2.5 shrink-0" style={{ borderBottom: '1px solid var(--border)' }}>
                <div className="flex items-center gap-2 min-w-0">
                  <span style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600 }}>{notificationTitle}</span>
                  <span
                    className="px-2 py-0.5 rounded-full text-xs font-semibold shrink-0"
                    style={{
                      background: unreadCount ? 'var(--teal-dim)' : 'var(--surface)',
                      color: unreadCount ? 'var(--teal-light)' : 'var(--text-muted)',
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    {unreadCount === 0
                      ? '—'
                      : role === 'worker' && typeof fw.notificationsUnread === 'function'
                        ? fw.notificationsUnread(unreadCount)
                        : `${unreadCount} new`}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={notifications.length === 0 || readCount === 0}
                    onClick={() => resetReadState(role)}
                    className="text-xs font-medium px-2 py-1 rounded-lg transition-opacity"
                    style={{
                      color: readCount ? 'var(--text-secondary)' : 'var(--text-muted)',
                      background: 'var(--surface)',
                      border: '1px solid var(--border)',
                      cursor: notifications.length === 0 || readCount === 0 ? 'not-allowed' : 'pointer',
                      opacity: notifications.length === 0 || readCount === 0 ? 0.5 : 1,
                      fontFamily: 'var(--font-sans)',
                    }}
                  >
                    {notifCopy('resetNotificationsReadLabel')}
                  </button>
                  <button
                    type="button"
                    disabled={notifications.length === 0 || unreadCount === 0}
                    onClick={() => markAllAsRead(role, notifications.map((x) => x.id))}
                    className="text-xs font-medium px-2 py-1 rounded-lg transition-opacity"
                    style={{
                      color: unreadCount ? 'var(--teal-light)' : 'var(--text-muted)',
                      background: 'var(--teal-dim)',
                      border: '1px solid var(--border)',
                      cursor: notifications.length === 0 || unreadCount === 0 ? 'not-allowed' : 'pointer',
                      opacity: notifications.length === 0 || unreadCount === 0 ? 0.5 : 1,
                      fontFamily: 'var(--font-sans)',
                    }}
                  >
                    {notifCopy('markAllNotificationsReadLabel')}
                  </button>
                </div>
              </div>

              <div className="overflow-y-auto flex-1 min-h-0">
                {notifications.length === 0 ? (
                  <p className="px-4 py-4 text-center" style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                    {emptyNotificationCopy}
                  </p>
                ) : (
                  notifications.map((n) => {
                    const meta = NOTIFICATION_TAG_META[n.tag] ?? NOTIFICATION_TAG_META.TASK
                    const read = isRead(role, n.id)
                    return (
                      <div
                        key={n.id}
                        className="flex items-stretch gap-0"
                        style={{
                          borderBottom: '1px solid var(--border)',
                          opacity: read ? 0.55 : 1,
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            markAsRead(role, n.id)
                            navigate(n.navigateTo)
                            setBellOpen(false)
                          }}
                          className="flex-1 min-w-0 text-left px-3 py-3 transition-colors hover:opacity-95"
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                          }}
                        >
                          <div className="flex items-start gap-2 mb-1">
                            <span
                              className="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wide"
                              style={{
                                fontFamily: 'var(--font-mono)',
                                background: meta.bg,
                                color: meta.color,
                              }}
                            >
                              {meta.label}
                            </span>
                            <p
                              style={{
                                color: 'var(--text-primary)',
                                fontSize: 12,
                                fontWeight: 600,
                                margin: 0,
                                lineHeight: 1.35,
                              }}
                            >
                              {n.title}
                            </p>
                          </div>
                          <p style={{ color: 'var(--text-muted)', fontSize: 11, margin: '4px 0 0', lineHeight: 1.45 }}>{n.body}</p>
                        </button>
                        <button
                          type="button"
                          title={notifCopy('markAsReadLabel')}
                          disabled={read}
                          onClick={(e) => {
                            e.stopPropagation()
                            markAsRead(role, n.id)
                          }}
                          className="shrink-0 px-2.5 py-3 text-[10px] font-semibold text-center self-stretch flex items-center justify-center rounded-none rounded-r-xl"
                          style={{
                            color: read ? 'var(--text-muted)' : 'var(--teal-light)',
                            background: 'var(--surface)',
                            borderLeft: '1px solid var(--border)',
                            cursor: read ? 'default' : 'pointer',
                            fontFamily: 'var(--font-mono)',
                            maxWidth: 72,
                            lineHeight: 1.2,
                          }}
                        >
                          {read ? 'Read' : notifCopy('markAsReadLabel')}
                        </button>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          )}
        </div>

        <div className="relative" ref={avatarRef}>
          <button
            onClick={() => {
              setAvatarOpen((o) => !o)
              setBellOpen(false)
            }}
            className="flex items-center gap-2 px-2 py-1.5 rounded-xl transition-colors"
            style={{ background: 'none', border: 'none', cursor: 'pointer' }}
            aria-label="User menu"
            aria-expanded={avatarOpen}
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
              style={{ width: 200, background: 'var(--card)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-lg)', zIndex: 1250 }}
            >
              <div className="px-4 py-3" style={{ borderBottom: '1px solid var(--border)' }}>
                <p style={{ color: 'var(--text-primary)', fontSize: 12, fontWeight: 600, marginBottom: 1 }}>{displayName}</p>
                <p className="truncate" style={{ color: 'var(--text-muted)', fontSize: 11 }}>{user?.email}</p>
              </div>

              <button
                type="button"
                onClick={openProfile}
                className="flex items-center gap-2.5 w-full px-4 py-2.5 text-sm transition-colors"
                style={{ color: 'var(--text-secondary)', background: 'none', border: 'none', cursor: 'pointer' }}
              >
                <User size={13} strokeWidth={1.6} />
                {role === 'worker' ? fw.myProfileLabel : 'My Profile'}
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-2.5 w-full px-4 py-2.5 text-sm transition-colors"
                style={{
                  color: 'var(--danger)',
                  borderTop: '1px solid var(--border)',
                  background: 'none',
                  borderLeft: 'none',
                  borderRight: 'none',
                  borderBottom: 'none',
                  cursor: 'pointer',
                }}
              >
                <LogOut size={13} strokeWidth={1.6} />
                {role === 'worker' ? fw.signOutLabel : 'Sign Out'}
              </button>
            </div>
          )}
        </div>
      </div>

      {profileOpen && (
        <div
          className="fixed inset-0 flex items-center justify-center px-4"
          style={{ zIndex: 1400, background: 'rgba(0,0,0,0.45)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-modal-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setProfileOpen(false)
          }}
        >
          <div
            className="w-full max-w-sm rounded-2xl overflow-hidden"
            style={{ background: 'var(--card)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-lg)' }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div
              className="flex items-center justify-between px-4 py-3"
              style={{
                borderBottom: '1px solid var(--border)',
                background: 'linear-gradient(135deg, var(--teal-dim) 0%, transparent 55%)',
              }}
            >
              <h2 id="profile-modal-title" style={{ color: 'var(--text-primary)', fontSize: 15, fontWeight: 700, margin: 0 }}>
                {role === 'worker' ? fw.profileModalTitle : 'My profile'}
              </h2>
              <button
                type="button"
                onClick={() => setProfileOpen(false)}
                className="p-1 rounded-lg"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                aria-label={role === 'worker' ? fw.profileCloseLabel : 'Close'}
              >
                <X size={18} />
              </button>
            </div>
            <div className="px-4 py-4 flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <div
                  className="flex items-center justify-center rounded-full shrink-0"
                  style={{
                    width: 52,
                    height: 52,
                    background: 'var(--teal-dim)',
                    border: '1px solid var(--border)',
                    boxShadow: 'var(--shadow-sm)',
                  }}
                >
                  <span style={{ color: 'var(--teal-light)', fontSize: 17, fontWeight: 800, fontFamily: 'var(--font-mono)' }}>
                    {user?.avatar ?? '?'}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate" style={{ color: 'var(--text-primary)', fontSize: 16, fontWeight: 700, letterSpacing: '-0.02em' }}>
                    {displayName}
                  </p>
                  <p className="truncate" style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 2 }}>{user?.email}</p>
                  {role === 'worker' && (
                    <span
                      className="inline-flex mt-2 rounded-full px-2.5 py-0.5"
                      style={{
                        fontSize: 10,
                        fontWeight: 600,
                        fontFamily: 'var(--font-mono)',
                        letterSpacing: '0.04em',
                        textTransform: 'uppercase',
                        background: 'var(--amber-dim)',
                        color: 'var(--amber)',
                        border: '1px solid rgba(245, 158, 11, 0.35)',
                      }}
                    >
                      {fw.workerZoneBadge}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <p
                  style={{
                    color: 'var(--text-muted)',
                    fontSize: 10,
                    fontFamily: 'var(--font-mono)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    margin: '0 0 8px',
                  }}
                >
                  {role === 'worker' ? fw.profileDetailsHeading : 'Account details'}
                </p>
                <dl
                  className="m-0 rounded-xl overflow-hidden"
                  style={{ border: '1px solid var(--border)', background: 'var(--surface)' }}
                >
                  {[
                    {
                      k: role === 'worker' ? fw.profileRoleLabel : 'Role',
                      v: role === 'worker' ? fw.workerRoleBadgeLabel : (ROLE_LABELS[role] ?? role),
                    },
                    {
                      k: role === 'worker' ? fw.profileEmailLabel : 'Email',
                      v: user?.email,
                      breakAll: true,
                    },
                    ...(role === 'worker' && user?.worker_id
                      ? [{ k: fw.profileWorkerIdLabel, v: user.worker_id, mono: true }]
                      : []),
                  ].map((row, i, arr) => (
                    <div
                      key={row.k}
                      className="flex items-center justify-between gap-3 px-3 py-2.5"
                      style={{
                        borderBottom: i < arr.length - 1 ? '1px solid var(--border)' : undefined,
                      }}
                    >
                      <dt className="m-0 shrink-0" style={{ color: 'var(--text-muted)', fontSize: 11, fontWeight: 500 }}>
                        {row.k}
                      </dt>
                      <dd
                        className={`m-0 text-right${row.breakAll ? '' : ' truncate'}`}
                        style={{
                          color: 'var(--text-secondary)',
                          fontSize: 13,
                          fontFamily: row.mono ? 'var(--font-mono)' : undefined,
                          ...(row.breakAll ? { wordBreak: 'break-all' } : {}),
                        }}
                        title={typeof row.v === 'string' ? row.v : undefined}
                      >
                        {row.v}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              <button
                type="button"
                onClick={() => setProfileOpen(false)}
                className="w-full py-2.5 rounded-xl text-sm font-medium"
                style={{ background: 'var(--teal-dim)', border: '1px solid var(--teal)', color: 'var(--teal-light)', cursor: 'pointer' }}
              >
                {role === 'worker' ? fw.profileCloseLabel : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
