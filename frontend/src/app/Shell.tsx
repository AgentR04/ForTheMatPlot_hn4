import { Boxes, ChartNoAxesColumn, Flag, LogOut, Menu, MessageSquareText, Moon, Network, PackageCheck, Scale, ScanLine, ShoppingBasket, Sun, Truck, Waves, Workflow } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useApi } from '../api/client'
import { Dialog, Loading, Logo } from '../ui/kit'
import { HOME, type Role, useSignOut, useUser } from './session'
import { toggleTheme, useDark } from './theme'
import { useFrameCopy } from '../worker/copy'

const Assistant = lazy(() => import('./Assistant'))

const NAV: Record<Role, { to: string; label: string; icon: typeof Boxes }[]> = {
  manager: [
    { to: '/overview', label: 'Flow', icon: Waves },
    { to: '/intake', label: 'Intake', icon: Scale },
    { to: '/batches', label: 'Batches', icon: Boxes },
    { to: '/flags', label: 'Flags', icon: Flag },
    { to: '/reports', label: 'Reports', icon: ChartNoAxesColumn },
    { to: '/network', label: 'Network', icon: Network },
    { to: '/model', label: 'Model', icon: Workflow },
  ],
  worker: [{ to: '/pickups', label: 'Pickups', icon: Truck }, { to: '/scan', label: 'Scan', icon: ScanLine }],
  brand: [{ to: '/verified', label: 'Verified material', icon: PackageCheck }, { to: '/reports', label: 'Reports', icon: ChartNoAxesColumn }],
  partner: [{ to: '/lots', label: 'Lots for sale', icon: ShoppingBasket }, { to: '/purchases', label: 'Your purchases', icon: PackageCheck }],
}

export function Shell() {
  const user = useUser()
  const signOut = useSignOut()
  const navigate = useNavigate()
  const location = useLocation()
  const dark = useDark()
  const [menu, setMenu] = useState(false)
  const [assistant, setAssistant] = useState(false)
  const { lang, t } = useFrameCopy(user.role === 'worker')
  const items = user.role === 'worker' ? NAV.worker.map((item) => ({ ...item, label: item.to === '/scan' ? t.navScan : t.navPickups })) : NAV[user.role]
  const canAsk = user.role === 'manager' || user.role === 'worker'
  const flags = useApi('/api/anomalies', { query: { status: 'OPEN', limit: 50 } }, { enabled: user.role === 'manager' })
  const openFlags = flags.data?.length ?? 0

  useEffect(() => { window.scrollTo(0, 0) }, [location.pathname])
  const leave = async () => { setMenu(false); await signOut(); navigate('/') }
  const bottom = items.slice(0, items.length > 5 ? 4 : 5)

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only z-50 bg-strap px-4 py-2 font-semibold text-on-strap focus:not-sr-only focus:fixed focus:left-2 focus:top-2">Skip to content</a>
      <header className="on-bottle no-print sticky top-0 z-30 bg-bottle text-on-bottle">
        <div className="gutter flex h-14 items-stretch gap-6">
          <Link to={HOME[user.role]} className="flex items-center text-2xl"><Logo /></Link>
          <nav aria-label="Main" lang={lang} className="hidden items-stretch gap-1 lg:flex">
            {items.map((item) => (
              <NavLink key={item.to} to={item.to}
                className={({ isActive }) => `relative flex items-center px-3 font-semibold hover:text-on-bottle ${isActive ? 'text-on-bottle after:absolute after:inset-x-2 after:-bottom-1 after:h-2 after:bg-strap' : 'text-on-bottle-muted'}`}>
                {item.label}
                {item.to === '/flags' && openFlags > 0 && <span className="num ms-1.5 bg-strap px-1.5 pb-0.5 pt-1 text-base text-on-strap" aria-label={`, ${openFlags} open`}>{openFlags}</span>}
              </NavLink>
            ))}
          </nav>
          <div className="ms-auto flex items-center gap-1">
            {canAsk && (
              <button type="button" onClick={() => setAssistant(true)} className="flex min-h-11 items-center gap-2 px-3 font-semibold hover:bg-white/10">
                <MessageSquareText aria-hidden className="size-5" /><span lang={lang} className="max-sm:sr-only">{t.ask}</span>
              </button>
            )}
            <button type="button" onClick={() => setMenu(true)} lang={lang} aria-label={`${t.account}, ${user.name}`} className="grid size-11 place-items-center hover:bg-white/10"><Menu aria-hidden /></button>
          </div>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="flex-1 pb-20 outline-none lg:pb-0">
        <Suspense fallback={<div className="gutter py-6"><Loading /></div>}><Outlet /></Suspense>
      </main>

      <nav aria-label="Main" lang={lang} className="on-bottle no-print fixed inset-x-0 bottom-0 z-30 flex bg-bottle pb-[env(safe-area-inset-bottom)] text-on-bottle lg:hidden">
        {bottom.map((item) => (
          <NavLink key={item.to} to={item.to} className={({ isActive }) => `relative grid min-h-15 flex-1 place-items-center content-center gap-0.5 text-sm font-semibold ${isActive ? 'text-on-bottle before:absolute before:inset-x-4 before:-top-1 before:h-2 before:bg-strap' : 'text-on-bottle-muted'}`}>
            <item.icon aria-hidden className="size-5" />{item.label}
          </NavLink>
        ))}
        {items.length > bottom.length && (
          <button type="button" onClick={() => setMenu(true)} className="grid min-h-15 flex-1 place-items-center content-center gap-0.5 text-sm font-semibold text-on-bottle-muted"><Menu aria-hidden className="size-5" />More</button>
        )}
      </nav>

      <Dialog open={menu} onClose={() => setMenu(false)} title={user.name} variant="sheet">
        <div className="flex flex-1 flex-col px-4 pb-6">
          <p className="text-muted">{user.email}</p>
          {items.length > bottom.length && (
            <nav aria-label="All screens" className="ruled mt-6 lg:hidden">
              {items.map((item) => <NavLink key={item.to} to={item.to} onClick={() => setMenu(false)} className="flex min-h-12 items-center gap-3 text-lg font-semibold"><item.icon aria-hidden className="size-5" />{item.label}</NavLink>)}
            </nav>
          )}
          <div lang={lang} className="ruled mt-6">
            <button type="button" onClick={toggleTheme} className="flex min-h-12 w-full items-center gap-3 font-semibold">{dark ? <Sun aria-hidden className="size-5" /> : <Moon aria-hidden className="size-5" />}{dark ? t.light : t.dark}</button>
            <button type="button" onClick={leave} className="flex min-h-12 w-full items-center gap-3 font-semibold"><LogOut aria-hidden className="size-5" />{t.signOut}</button>
          </div>
        </div>
      </Dialog>
      {canAsk && (
        <Dialog open={assistant} onClose={() => setAssistant(false)} title={t.ask} variant="sheet">
          <Suspense fallback={<div className="px-4"><Loading /></div>}><Assistant close={() => setAssistant(false)} /></Suspense>
        </Dialog>
      )}
    </div>
  )
}
