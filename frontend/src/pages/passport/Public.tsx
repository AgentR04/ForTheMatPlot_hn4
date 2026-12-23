import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { HOME, useSession } from '../../app/session'
import { Logo } from '../../ui/kit'

export function Public({ children }: { children: ReactNode }) {
  const user = useSession({ probe: false }).data
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="on-bottle no-print bg-bottle text-on-bottle">
        <div className="gutter flex h-14 items-center justify-between gap-4">
          <Link to="/" className="flex min-h-11 items-center text-2xl"><Logo /></Link>
          <nav aria-label="Main" className="flex items-center gap-1 font-semibold">
            <Link to="/verify" className="flex min-h-11 items-center px-3 hover:bg-white/10">Check a passport</Link>
            <Link to={user ? HOME[user.role] : '/login'} className="flex min-h-11 items-center px-3 hover:bg-white/10 max-sm:hidden">{user ? 'Back to work' : 'Sign in'}</Link>
          </nav>
        </div>
      </header>
      <main id="main" className="flex-1">{children}</main>
    </div>
  )
}
