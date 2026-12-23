import { MapPin, ScanLine } from 'lucide-react'
import { Link } from 'react-router'
import { type S, useApi } from '../api/client'
import { useUser } from '../app/session'
import { kg, materialColor, today } from '../lib/format'
import { Failed, Loading } from '../ui/kit'
import { type Lang, useCopy } from './copy'
import { remembered } from './queue'

type Pickup = S['PickupOut']
const date = (ymd: string, lang: Lang) => new Date(`${ymd}T12:00:00`).toLocaleDateString(`${lang}-IN`, { weekday: 'long', day: 'numeric', month: 'long' })

export default function Pickups() {
  const user = useUser()
  const { lang, t, materials } = useCopy()
  const answer = useApi('/api/pickups', {}, { refetchInterval: 60_000 })
  const list = remembered(`pickups-${user.id}`, answer.data)
  if (!list) return <div className="px-4">{answer.isError ? <div className="py-6"><Failed error={answer.error} retry={() => answer.refetch()} /></div> : <Loading />}</div>

  const now = today()
  const todo = list.filter((p) => p.status === 'ASSIGNED').sort((a, b) => a.due_on.localeCompare(b.due_on))
  const done = list.filter((p) => p.status !== 'ASSIGNED')
  const [next, ...rest] = todo
  return (
    <div className="px-4 pb-8 pt-6">
      <h1 className="sr-only">{t.title}</h1>
      {next ? <Label pickup={next} when={next.due_on < now ? t.overdue : next.due_on === now ? t.today : date(next.due_on, lang)} late={next.due_on < now} /> : (
        <div className="py-6"><p className="head text-2xl leading-tight!">{t.none}</p><p className="mt-3 text-lg text-muted">{t.noneHelp}</p></div>
      )}
      <Link to="/scan" className={`btn mt-4 min-h-16 w-full text-xl ${next ? '' : 'btn-strap'}`}><ScanLine aria-hidden />{t.scan}</Link>

      {rest.length > 0 && <>
        <h2 className="head mt-10 text-xl">{t.later}</h2>
        <ul className="ruled mt-3">{rest.map((p) => (
          <li key={p.id}><Link to={`/scan?bin=${p.bin.id}`} className="grid min-h-18 grid-cols-[4.5rem_1fr] items-center gap-3 py-2">
            <span className="num text-[2.1rem]">{p.bin.id.replace('BIN-', '')}</span>
            <span><span className="block text-lg font-semibold leading-snug">{p.bin.name}</span><span className={p.due_on < now ? 'font-semibold text-loss' : 'text-muted'}>{p.due_on < now ? t.overdue : p.due_on === now ? t.today : date(p.due_on, lang)}</span></span>
          </Link></li>))}
        </ul>
      </>}
      {done.length > 0 && <>
        <h2 className="head mt-10 text-xl">{t.done}</h2>
        <ul className="ruled mt-3">{done.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-4 py-3">
            <span><span className="block font-semibold">{p.bin.name}</span><span className="text-muted">{p.status === 'RECEIVED' ? t.weighed : p.status === 'CANCELLED' ? t.cancelled : t.onway}</span></span>
            {p.estimated_kg !== null && p.material && <span className="flex items-center gap-2 text-end"><span className="num text-xl">{kg(p.estimated_kg)}<small>kg</small></span><span role="img" aria-label={materials[p.material]} className="mass-fill size-4" style={{ background: materialColor(p.material) }} /></span>}
          </li>))}
        </ul>
      </>}
    </div>
  )
}

/** The next bin, drawn as the label printed on it, so it can be matched at a glance in the street. */
function Label({ pickup: { bin }, when, late }: { pickup: Pickup; when: string; late: boolean }) {
  const { t, materials } = useCopy()
  return (
    <section aria-label={bin.name} className="border-4 border-ink bg-plate">
      <p className={`px-4 py-2 text-lg font-semibold ${late ? 'bg-loss text-steel' : 'bg-ink text-steel'}`}>{when}</p>
      <div className="px-4 pb-4 pt-5">
        <p className="num text-[clamp(6rem,34vw,10rem)]">{bin.id.replace('BIN-', '')}</p>
        <p className="head mt-4 text-2xl leading-tight!">{bin.name}</p>
        <p className="mt-1 text-lg text-muted" lang="en">{bin.address}</p>
        <p className="mt-4 flex items-center gap-2.5 text-lg font-semibold"><span aria-hidden className="mass-fill size-6" style={{ background: materialColor(bin.material) }} />{materials[bin.material]}</p>
      </div>
      <div className="grid grid-cols-[auto_1fr] border-t-4 border-ink">
        <a href={`https://www.google.com/maps/dir/?api=1&destination=${bin.lat},${bin.lng}`} target="_blank" rel="noreferrer" className="flex min-h-16 items-center gap-2 border-e-4 border-ink px-4 text-lg font-semibold"><MapPin aria-hidden />{t.map}</a>
        <Link to={`/scan?bin=${bin.id}`} className="grid min-h-16 place-items-center bg-strap px-3 text-center text-xl font-semibold text-on-strap">{t.go}</Link>
      </div>
    </section>
  )
}
