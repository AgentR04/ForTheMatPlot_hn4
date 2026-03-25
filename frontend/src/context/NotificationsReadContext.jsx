import { createContext, useCallback, useContext, useMemo, useState } from 'react'

const storageKeyFor = (role) => `circulens_notif_read_${role ?? 'guest'}`

/** Roles that may persist notification read IDs (keep in sync with AuthContext roles) */
const ROLES_WITH_STORAGE = ['manager', 'worker', 'brand']

const NotificationsReadContext = createContext(null)

export function NotificationsReadProvider({ children }) {
  const [readByRole, setReadByRole] = useState(() => ({}))

  const loadRole = useCallback((role) => {
    if (!role) return new Set()
    try {
      const raw = sessionStorage.getItem(storageKeyFor(role))
      if (!raw) return new Set()
      const arr = JSON.parse(raw)
      return new Set(Array.isArray(arr) ? arr : [])
    } catch {
      return new Set()
    }
  }, [])

  const persist = useCallback((role, set) => {
    if (!role) return
    if (set.size === 0) {
      sessionStorage.removeItem(storageKeyFor(role))
      return
    }
    sessionStorage.setItem(storageKeyFor(role), JSON.stringify([...set]))
  }, [])

  const markAsRead = useCallback(
    (role, id) => {
      if (!role || !id) return
      setReadByRole((prev) => {
        const current = prev[role] ?? loadRole(role)
        const next = new Set(current)
        next.add(id)
        persist(role, next)
        return { ...prev, [role]: next }
      })
    },
    [loadRole, persist]
  )

  const markAllAsRead = useCallback(
    (role, ids) => {
      if (!role || !ids?.length) return
      setReadByRole((prev) => {
        const current = prev[role] ?? loadRole(role)
        const next = new Set(current)
        ids.forEach((id) => next.add(id))
        persist(role, next)
        return { ...prev, [role]: next }
      })
    },
    [loadRole, persist]
  )

  /** Drop persisted + in-memory read state for one role (all notifications show as unread again). */
  const resetReadState = useCallback((role) => {
    if (!role) return
    sessionStorage.removeItem(storageKeyFor(role))
    setReadByRole((prev) => {
      const next = { ...prev }
      delete next[role]
      return next
    })
  }, [])

  /** Clear stored read IDs for every known role (e.g. after logout or full demo reset). */
  const resetAllRolesReadState = useCallback(() => {
    ROLES_WITH_STORAGE.forEach((r) => sessionStorage.removeItem(storageKeyFor(r)))
    setReadByRole({})
  }, [])

  const isRead = useCallback(
    (role, id) => {
      const set = readByRole[role] ?? loadRole(role)
      return set.has(id)
    },
    [readByRole, loadRole]
  )

  const value = useMemo(
    () => ({ markAsRead, markAllAsRead, isRead, resetReadState, resetAllRolesReadState }),
    [markAsRead, markAllAsRead, isRead, resetReadState, resetAllRolesReadState]
  )

  return (
    <NotificationsReadContext.Provider value={value}>
      {children}
    </NotificationsReadContext.Provider>
  )
}

export function useNotificationsRead() {
  const ctx = useContext(NotificationsReadContext)
  if (!ctx) throw new Error('useNotificationsRead must be used within NotificationsReadProvider')
  return ctx
}
