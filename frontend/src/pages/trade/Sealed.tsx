import { Search } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import type { S } from '../../api/client'
import { day, kg, materialLabel, plural, shortId } from '../../lib/format'
import { Button, Empty } from '../../ui/kit'
import { MassBar } from '../../ui/MassBar'

const PAGE = 25

/** Sealed batches as strapped bars on one scale. Used by brands, buyers and the reports page. */
export function Sealed({ rows, showBuyer = true }: { rows: S['PassportRow'][]; showBuyer?: boolean }) {
  const [search, setSearch] = useState('')
  const [count, setCount] = useState(PAGE)
  const term = search.trim().toLowerCase()
  const found = rows.filter((r) => `${r.batch_id} ${materialLabel[r.material]} ${r.buyer}`.toLowerCase().includes(term))
  const scale = Math.max(...found.map((r) => r.kg), 1)
  return (
    <>
      <label className="no-print relative block max-w-md"><span className="sr-only">Search by batch, material or buyer</span><Search aria-hidden className="absolute start-3 top-3 size-5 text-muted" />
        <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setCount(PAGE) }} placeholder="Batch, material or buyer" className="input ps-10" /></label>
      <p role="status" className="mt-2 text-sm text-muted">{plural(found.length, 'sealed batch', 'sealed batches')}, {kg(found.reduce((s, r) => s + r.kg, 0))} kg</p>
      {found.length === 0 && <div className="mt-4"><Empty title="Nothing matches that">Check the batch number, or search for a material.</Empty></div>}
      <ul className="ruled mt-4">{found.map((r, i) => (
        // Paper has no "Show more", so a printed report lists every batch.
        <li key={r.batch_id} className={i < count ? '' : 'hidden print:list-item'}>
          <Link to={`/passport/${r.batch_id}`} className="group grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-x-6 gap-y-1 py-3 hover:bg-plate md:grid-cols-[6rem_minmax(0,1fr)_20rem]">
            <span className="num text-[1.9rem]">{kg(r.kg)}<small>kg</small></span>
            <MassBar sealed height={24} scale={scale} parts={[{ key: 'm', kg: r.kg, kind: 'material', material: r.material }]} label={`${kg(r.kg)} kg of ${materialLabel[r.material]}, sealed`} />
            <span className="max-md:col-start-2"><span className="block font-semibold group-hover:underline">{materialLabel[r.material]} {r.grade}, <span className="code">{shortId(r.batch_id)}</span></span><span className="block text-sm text-muted">{showBuyer && `${r.buyer.split(',')[0]}, `}{day(r.sealed_at)}, trust {r.trust_score}</span></span>
          </Link>
        </li>))}</ul>
      {found.length > count && <Button className="no-print mt-5" onClick={() => setCount(count + PAGE * 2)}>Show more</Button>}
    </>
  )
}
