import { useEffect } from 'react'
import { Link } from 'react-router'
import { HOME, useSession } from '../app/session'
import { Button } from '../ui/kit'
import { Public } from './passport/Public'

export function NotFound() {
  const user = useSession({ probe: false }).data
  return (
    <Public>
      <div className="gutter py-12 sm:py-20">
        <h1 className="head max-w-[14ch] text-5xl sm:text-7xl">There is nothing at this address</h1>
        <p className="mt-5 max-w-prose text-lg">Check the link for a missing letter. If you have a batch number, look up its passport instead.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/verify" className="btn btn-strap">Check a passport</Link>
          <Link to={user ? HOME[user.role] : '/'} className="btn">{user ? 'Back to work' : 'Start page'}</Link>
        </div>
      </div>
    </Public>
  )
}

/** Shown when a screen cannot start. After a release, a tab left open asks for files that are gone, and
 *  loading the page again fixes that, so try it once before saying anything. */
export function Broken() {
  useEffect(() => {
    const last = Number(sessionStorage.getItem('circulens-reload') ?? 0)
    if (navigator.onLine && Date.now() - last > 60_000) { sessionStorage.setItem('circulens-reload', String(Date.now())); location.reload() }
  }, [])
  return (
    <main className="gutter py-12 sm:py-20">
      <h1 className="head max-w-[14ch] text-5xl sm:text-7xl">This page could not start</h1>
      <p role="alert" className="mt-5 max-w-prose text-lg">Nothing you recorded is lost. Check your connection, then load the page again.</p>
      <Button kind="strap" className="mt-8" onClick={() => location.reload()}>Load it again</Button>
    </main>
  )
}
