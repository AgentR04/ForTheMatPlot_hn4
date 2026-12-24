import { Flag, Search } from 'lucide-react'
import { type FormEvent, useEffect, useRef } from 'react'
import { Link, useSearchParams } from 'react-router'
import { type S, useApi } from '../api/client'
import { day, dayShort, kgFine, MATERIALS, type Material, materialLabel, plural, shortId, statusLabel, ticks } from '../lib/format'
import { Button, Empty, Failed, Loading } from '../ui/kit'
import { MassBar, type Part } from '../ui/MassBar'

const PAGE = 25
type Status = S['BatchStatus']
const ORDER: Status[] = ['RECEIVED', 'SEGREGATED', 'PROCESSED', 'READY', 'DISPATCHED', 'SPLIT', 'REJECTED']

export default function Batches() {
  const [params, setParams] = useSearchParams()
  const search = useRef<HTMLInputElement>(null)
  const status = ORDER.find((s) => s === params.get('status'))
  const material = MATERIALS.find((m) => m === params.get('material'))
  const vendor = params.get('vendor') ?? undefined
  const flagged = params.get('flagged') === '1'
  const q = params.get('q') ?? ''
  const offset = Math.max(0, Math.floor(Number(params.get('offset')) || 0))
  const batches = useApi('/api/batches', { query: { status, material, vendor_id: vendor, flagged, q, limit: PAGE, offset } }, { keep: true })
  const vendors = useApi('/api/vendors')
  const data = batches.data

  const set = (changes: Record<string, string | null>) => {
    // From the address bar, not from the last render, so two quick changes both count.
    const next = new URLSearchParams(window.location.search)
    next.delete('offset')
    for (const [key, value] of Object.entries(changes)) if (value) next.set(key, value); else next.delete(key)
    setParams(next)
  }
  const filtered = !!(status || material || vendor || flagged || q)
  useEffect(() => { if (search.current && search.current.value !== q) search.current.value = q }, [q])
  const page = (to: number) => { const next = new URLSearchParams(params); if (to) next.set('offset', String(to)); else next.delete('offset'); setParams(next); window.scrollTo(0, 0) }

  const all = data ? Object.values(data.counts).reduce((a, b) => a + b, 0) : 0
  const heaviest = Math.max(...(data?.items.map((b) => b.intake_kg) ?? [0]))
  const scale = heaviest / 0.86 // the rest is room for the heaviest one's label
  const marks = ticks(scale, 6)

  return (
    <div className="gutter pb-16 pt-6">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <h1 className="head text-2xl">{filtered && data ? plural(data.total, 'batch', 'batches') : 'Batches'}</h1>
        <form role="search" className="flex w-full max-w-md" onSubmit={(e: FormEvent) => { e.preventDefault(); set({ q: search.current?.value.trim() || null }) }}>
          <label htmlFor="q" className="sr-only">Batch number or vendor</label>
          <input ref={search} id="q" type="search" defaultValue={q} placeholder="Batch number or vendor" className="input border-e-0!" />
          <Button type="submit" aria-label="Search" className="shrink-0"><Search aria-hidden className="size-5" /></Button>
        </form>
      </div>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div role="group" aria-label="Where they are" className="-mx-4 flex max-w-[100vw] overflow-x-auto ps-4 pe-12 max-sm:[mask-image:linear-gradient(90deg,#000_calc(100%-4rem),transparent)] sm:mx-0 sm:flex-wrap sm:px-0">
          {([undefined, ...ORDER] as (Status | undefined)[]).map((s) => {
            const count = s ? data?.counts[s] ?? 0 : all
            if (s && !count && s !== status) return null
            return (
              <button key={s ?? 'all'} type="button" aria-pressed={status === s} onClick={() => set({ status: s ?? null })}
                className="group me-6 shrink-0 border-b-4 border-transparent pb-1.5 text-start aria-pressed:border-ink hover:border-line aria-pressed:hover:border-ink">
                <span className="num num-md block pt-2">{count.toLocaleString('en-IN')}</span><span className="text-sm">{s ? statusLabel[s] : 'All'}</span>
              </button>
            )
          })}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="sr-only" htmlFor="material">Material</label>
          <select id="material" className="input w-auto!" value={material ?? ''} onChange={(e) => set({ material: e.target.value || null })}>
            <option value="">Every material</option>{MATERIALS.map((m) => <option key={m} value={m}>{materialLabel[m]}</option>)}
          </select>
          <label className="sr-only" htmlFor="vendor">Vendor</label>
          <select id="vendor" className="input w-auto! max-w-52" value={vendor ?? ''} onChange={(e) => set({ vendor: e.target.value || null })}>
            <option value="">Every vendor</option>{vendors.data?.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold"><input type="checkbox" className="size-5 accent-[var(--ink)]" checked={flagged} onChange={(e) => set({ flagged: e.target.checked ? '1' : null })} />Open flags only</label>
        </div>
      </div>

      <div className={`mt-6 transition-opacity ${batches.isPlaceholderData ? 'opacity-50' : ''}`}>
        {batches.isError && !data ? <Failed error={batches.error} retry={() => batches.refetch()} />
          : !data ? <Loading rows={10} label="Loading batches" />
            : data.items.length === 0 ? (filtered
              ? <Empty title="No batch matches that"><Button kind="quiet" className="-ms-2" onClick={() => setParams({})}>Show all batches</Button></Empty>
              : <Empty title="No batches yet"><p>A batch starts when a load is weighed. <Link to="/intake" className="link">Weigh in a load</Link></p></Empty>)
              : (
                <>
                  <div aria-hidden className="batch-row sticky top-14 z-10 bg-steel text-sm text-muted max-md:hidden">
                    <span /><span />
                    <div className="relative h-8 border-b-2 border-ink">{marks.map((t, i) => <span key={t} className="tab absolute bottom-0 h-4 border-s border-ink ps-1 leading-3" style={{ left: `${(t / scale) * 100}%` }}>{kgFine(t)}{i === 0 && ' kg'}</span>)}</div>
                    <span />
                  </div>
                  <ol>
                    {data.items.map((b, i) => <Row key={b.id} b={b} scale={scale} step={((marks[1] ?? scale) / scale) * 100} newDay={i === 0 || day(b.created_at) !== day(data.items[i - 1]!.created_at)} />)}
                  </ol>
                  <nav aria-label="Pages" className="mt-6 flex items-center gap-4">
                    <Button disabled={offset === 0} onClick={() => page(Math.max(0, offset - PAGE))}>Newer</Button>
                    <span className="tab">{offset + 1} to {offset + data.items.length} of {data.total.toLocaleString('en-IN')}</span>
                    <Button disabled={offset + PAGE >= data.total} onClick={() => page(offset + PAGE)}>Older</Button>
                  </nav>
                </>
              )}
      </div>
    </div>
  )
}

function Row({ b, scale, step, newDay }: { b: S['BatchRow']; scale: number; step: number; newDay: boolean }) {
  const split = b.status === 'SPLIT', rejected = b.status === 'REJECTED'
  const kept = split || rejected ? 0 : b.current_kg
  const lost = split ? 0 : Math.max(b.intake_kg - kept, 0)
  const parts: Part[] = [
    { key: 'kept', kg: kept, kind: 'material', material: b.material },
    { key: 'split', kg: split ? b.intake_kg : 0, kind: 'guess' },
    { key: 'lost', kg: lost, kind: 'lost' },
  ]
  const weight = split ? b.intake_kg : kept
  const end = (Math.max(b.intake_kg, weight) / scale) * 100
  return (
    <li className={newDay ? 'border-t-2 border-ink md:border-t' : 'md:border-t md:border-line'}>
      <Link to={`/batches/${b.id}`} className="batch-row group items-center py-2.5 hover:bg-plate md:py-0" aria-label={`${b.id}, ${materialLabel[b.material as Material]} from ${b.vendor_name}, ${kgFine(weight)} kg, ${statusLabel[b.status]}${b.open_flags ? `, ${plural(b.open_flags, 'open flag')}` : ''}`}>
        <span className={`text-sm font-semibold ${newDay ? '' : 'md:invisible'} max-md:hidden`}>{dayShort(b.created_at)}</span>
        <span className="min-w-0 md:py-2.5">
          <span className="num text-xl group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">{shortId(b.id)}</span> <span className="font-semibold">{materialLabel[b.material as Material]}</span>
          <span className="block truncate text-sm text-muted">{b.vendor_name}<span className="md:hidden">, {dayShort(b.created_at)}</span></span>
        </span>
        <span className="relative flex items-center self-stretch max-md:order-last max-md:col-span-2 max-md:mt-1.5" style={{ backgroundImage: 'linear-gradient(90deg, transparent calc(100% - 1px), var(--line) 0)', backgroundSize: `${step}% 100%` }}>
          <MassBar scale={scale} parts={parts} height={26} sealed={b.status === 'DISPATCHED'} />
          <span className={`num pointer-events-none absolute text-lg halo`} style={{ left: `calc(max(3px, ${end}%) + 8px)` }}>{kgFine(weight)}</span>
        </span>
        <span className="flex items-center justify-between gap-2 text-sm max-md:justify-end">
          {statusLabel[b.status]}{b.grade && b.grade !== 'REJECT' && `, ${b.grade}`}
          {b.open_flags > 0 && <span className="flex items-center gap-1 font-bold text-loss"><Flag aria-hidden className="size-4 fill-current" />{b.open_flags}</span>}
        </span>
      </Link>
    </li>
  )
}
