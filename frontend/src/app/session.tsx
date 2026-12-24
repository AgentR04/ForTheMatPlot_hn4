import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Navigate, Outlet, useLocation } from 'react-router'
import { ApiError, call, queryClient, type S, useApi } from '../api/client'
import { Failed, Loading } from '../ui/kit'

export type User = S['UserOut']
export type Role = S['Role']
export const HOME: Record<Role, string> = { manager: '/overview', worker: '/pickups', brand: '/verified', partner: '/lots' }

const LAST_USER = 'circulens-user'
let acting: number | null | undefined
export function rememberUser(user: User | null) {
  const id = user?.id ?? null
  if (acting !== undefined && acting !== id) {
    // A different person: nothing fetched for the last one may stay on screen or in memory.
    const personal = { predicate: (q: { queryKey: readonly unknown[] }) => q.queryKey[0] !== 'session' && q.queryKey[0] !== '/api/config' }
    if (user) void queryClient.resetQueries(personal)
    else queryClient.removeQueries(personal)
  }
  acting = id
  if (user) localStorage.setItem(LAST_USER, JSON.stringify(user))
  else {
    localStorage.removeItem(LAST_USER)
    // What the plant sent this person goes too. Unsent pickups stay: they are the only record of a real load.
    Object.keys(localStorage).filter((key) => /^circulens-(pickups-|bins$)/.test(key)).forEach((key) => localStorage.removeItem(key))
  }
}
// Signing in or out in one tab changes who every other tab is acting for.
addEventListener('storage', (event) => { if (event.key === LAST_USER || event.key === null) void queryClient.invalidateQueries({ queryKey: ['session'] }) })

/** Null means signed out. Offline, a worker keeps the account last seen on this phone. */
/** Public pages pass `probe: false`: without a remembered sign-in there is nothing to ask the server. */
export function useSession({ probe = true } = {}) {
  return useQuery<User | null, ApiError>({
    enabled: probe || localStorage.getItem(LAST_USER) !== null,
    queryKey: ['session'],
    staleTime: 60_000,
    queryFn: async () => {
      try {
        const user = await call('get', '/api/me')
        rememberUser(user)
        return user
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          rememberUser(null)
          return null
        }
        const saved = localStorage.getItem(LAST_USER)
        if (saved && error instanceof ApiError && error.status === 0) {
          const user = JSON.parse(saved) as User
          if (user.role === 'worker') { rememberUser(user); return user }
        }
        throw error
      }
    },
  })
}
export function useUser(): User {
  const { data } = useSession()
  if (!data) throw new Error('This screen needs a signed-in user.')
  return data
}

/** In a shared demo the server refuses changes to people and places, and does not keep notes. */
export const useLocked = () => useApi('/api/config').data?.locked ?? false

export function useSignOut() {
  const client = useQueryClient()
  return async () => {
    await call('post', '/api/logout').catch(() => {})
    rememberUser(null)
    client.clear()
    client.setQueryData(['session'], null)
  }
}

export function Guard({ roles }: { roles: Role[] }) {
  const session = useSession()
  const location = useLocation()
  if (session.isPending) return <div className="gutter"><Loading label="Checking who is signed in" /></div>
  if (session.isError) return <div className="gutter py-10"><Failed error={session.error} retry={() => session.refetch()} /></div>
  if (!session.data) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
  if (!roles.includes(session.data.role)) return <Navigate to={HOME[session.data.role]} replace />
  return <Outlet />
}
