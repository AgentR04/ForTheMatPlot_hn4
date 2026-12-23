import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { type S, useApi } from '../api/client'
import { ago, day, kgFine, materialLabel } from '../lib/format'
import { Evidence } from '../ui/Evidence'
import { Button, Failed, Loading } from '../ui/kit'
import { ReviewForm, severityWord } from './batch/Flag'

type FlagOut = S['AnomalyOut']
const WEIGHT: Record<S['Severity'], number> = { HIGH: 0, MEDIUM: 1, LOW: 2 }

export default function Flags() {
  const open = useApi('/api/anomalies', { query: { status: 'OPEN', limit: 200 } })
  const recent = useApi('/api/anomalies', { query: { limit: 60 } })
  const queue = [...(open.data ?? [])].sort((a, b) => WEIGHT[a.severity] - WEIGHT[b.severity] || b.created_at.localeCompare(a.created_at))
  const reviewed = (recent.data ?? []).filter((f) => f.status !== 'OPEN').sort((a, b) => (b.reviewed_at ?? '').localeCompare(a.reviewed_at ?? ''))
  const [chosen, setChosen] = useState<number | null>(null)
  const [verdict, setVerdict] = useState<S['ReviewIn']['status'] | null>(null)
  const [all, setAll] = useState(false)
  const note = useRef<HTMLTextAreaElement>(null)
  const at = Math.max(0, queue.findIndex((f) => f.id === chosen))
  const current = queue[at]
  const go = (index: number) => {
    const flag = queue[Math.min(Math.max(index, 0), queue.length - 1)]
    if (!flag) return
    setChosen(flag.id); setVerdict(null)
    document.getElementById(`queue-${flag.id}`)?.scrollIntoView({ block: 'nearest' })
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (e.ctrlKey || e.metaKey || e.altKey || target.closest('input:not([type=radio]), textarea, select, dialog')) return
      if (e.key === 'j') go(at + 1)
      else if (e.key === 'k') go(at - 1)
      else if (e.key === 'r') setVerdict('CONFIRMED')
      else if (e.key === 'f') setVerdict('DISMISSED')
      else if (e.key === 'n') note.current?.focus()
      else return
      e.preventDefault()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  if (open.isError && !open.data) return <div className="gutter py-10"><Failed error={open.error} retry={() => open.refetch()} /></div>
  if (!open.data) return <div className="gutter py-10"><Loading rows={5} label="Loading flags" /></div>
  return (
    <div className="pb-16">
      <div className="gutter flex flex-wrap items-end justify-between gap-x-10 gap-y-3 pb-5 pt-6">
        <h1 className="flex items-end gap-4"><span className="num num-xl">{queue.length}</span><span className="pb-0.5 text-lg font-semibold leading-tight">{queue.length === 1 ? 'reading does' : 'readings do'}<br />not add up</span></h1>
        {current && <p className="text-sm text-muted max-lg:hidden"><Key k="J" /> <Key k="K" /> next and back, <Key k="R" /> real, <Key k="F" /> false alarm, <Key k="N" /> note</p>}
      </div>

      {current ? (
        <section aria-label="Reviewing now" className="border-y-4 border-ink bg-plate">
          <div className="gutter grid gap-x-14 gap-y-8 py-8 lg:grid-cols-[minmax(0,1.7fr)_minmax(18rem,1fr)]">
            <div className="min-w-0">
              <h2 className="head text-2xl">{current.label}</h2>
              <p className="mt-1"><Link className="link" to={`/batches/${current.batch_id}`}>{current.batch_id}</Link>, {materialLabel[current.material]}. <span className="font-semibold text-loss">{severityWord[current.severity]}</span>{current.severity === 'HIGH' && ', so the batch cannot be sold until this is reviewed'}. Raised {ago(current.created_at)}.</p>
              <div className="mt-5"><Evidence flag={current} /></div>
              <p className="mt-5 max-w-[65ch] text-lg">{current.explanation}</p>
              {typeof current.evidence.batches_compared === 'number' && <p className="mt-1 text-sm text-muted">Compared with {current.evidence.batches_compared} earlier batches of {materialLabel[current.material]}.</p>}
            </div>
            <ReviewForm key={current.id} flag={current} noteRef={note} verdict={verdict} setVerdict={setVerdict} onDone={() => { setChosen(queue[at + 1]?.id ?? queue[at - 1]?.id ?? null); setVerdict(null) }} />
          </div>
        </section>
      ) : (
        <section className="border-y-4 border-ink bg-plate"><div className="gutter py-10"><h2 className="head text-2xl">Every reading adds up</h2><p className="mt-1 max-w-[60ch] text-muted">New weights are checked as they are recorded. Anything out of the ordinary will wait here for you.</p></div></section>
      )}

      {queue.length > 1 && (
        <ol aria-label="Waiting for review" className="gutter ruled border-t-0!">
          {queue.map((f, i) => (
            <li key={f.id} id={`queue-${f.id}`} className="scroll-my-24">
              <button type="button" aria-current={i === at || undefined} onClick={() => go(i)} className="grid w-full items-center gap-x-10 gap-y-1 border-s-8 border-transparent py-3 ps-4 text-start hover:bg-plate aria-[current]:border-loss sm:grid-cols-[1fr_1fr_8rem]">
                <span className="font-semibold">{f.label}, {f.batch_id}</span><Summary flag={f} /><span className="text-sm text-muted sm:text-end">{severityWord[f.severity]}, {ago(f.created_at)}</span>
              </button>
            </li>
          ))}
        </ol>
      )}

      {reviewed.length > 0 && (
        <section className="gutter mt-12" aria-labelledby="reviewed">
          <h2 id="reviewed" className="head text-2xl">Already reviewed</h2>
          <ul className="ruled mt-4">
            {(all ? reviewed : reviewed.slice(0, 10)).map((f) => (
              <li key={f.id} className="grid gap-x-10 gap-y-2 py-4 lg:grid-cols-[minmax(0,15rem)_minmax(0,22rem)_1fr]">
                <div><p className="font-semibold">{f.label}</p><p className="text-sm"><Link className="link" to={`/batches/${f.batch_id}`}>{f.batch_id}</Link></p></div>
                <Summary flag={f} />
                <div><p><b>{f.status === 'CONFIRMED' ? 'Real problem.' : 'False alarm.'}</b> {f.note}</p><p className="text-sm text-muted">{f.reviewed_by}{f.reviewed_at && `, ${day(f.reviewed_at)}`}</p></div>
              </li>
            ))}
          </ul>
          {!all && reviewed.length > 10 && <Button className="mt-5" onClick={() => setAll(true)}>Show {reviewed.length - 10} more</Button>}
        </section>
      )}
    </div>
  )
}

const Key = ({ k }: { k: string }) => <kbd className="mx-0.5 inline-grid size-6 place-items-center border border-b-2 border-muted bg-plate font-sans text-sm font-semibold text-ink">{k}</kbd>

/** The same drawing at list size: a track, the acceptable part, and where the reading fell. */
function Summary({ flag }: { flag: FlagOut }) {
  const e = flag.evidence as Record<string, number>
  const n = (key: string) => e[key] ?? 0
  const lines: Record<string, [reading: number, from: number, to: number, text: string]> = {
    EXCESSIVE_LOSS: [n('loss_pct'), 0, n('limit_pct'), `${kgFine(n('loss_pct'))}% lost, ${kgFine(n('limit_pct'))}% is the limit`],
    VENDOR_QUALITY: [n('contamination_pct'), 0, Math.max(n('usual_pct') * 2, 6), `${kgFine(n('contamination_pct'))}% dirt, usually ${kgFine(n('usual_pct'))}%`],
    FAR_FROM_BIN: [n('distance_m'), 0, n('limit_m'), `${kgFine(n('distance_m') / 1000)} km from the bin`],
    TOO_FAST: [n('duration_min'), n('minimum_min'), n('minimum_min') * 2, n('duration_min') < n('minimum_min') ? `${kgFine(n('duration_min'))} min, needs ${kgFine(n('minimum_min'))}` : `${kgFine(n('duration_min'))} min, just short of what it needs`],
    TRANSIT_LOSS: [n('weighed_kg'), n('estimated_kg') * 0.65, n('estimated_kg') * 1.2, `${kgFine(n('weighed_kg'))} kg against ${kgFine(n('estimated_kg'))} kg estimated`],
    WEIGHT_GAIN: [n('output_kg'), 0, n('input_kg'), `${kgFine(n('input_kg'))} kg in, ${kgFine(n('output_kg'))} kg out`],
    UNACCOUNTED: [n('output_kg'), n('input_kg') * 0.9, n('input_kg'), `${kgFine(n('missing_kg'))} kg has no record`],
  }
  const line = lines[flag.rule]
  if (!line) return <span className="text-sm text-muted">{kgFine(n('loss_pct'))}% lost at {n('kg_per_min')} kg a minute</span>
  const [reading, from, to, text] = line
  const max = Math.max(reading, to) * 1.08 || 1
  const at = (v: number) => `${(v / max) * 100}%`
  return (
    <div>
      <div aria-hidden className="relative h-3 bg-well"><span className="absolute inset-y-0 bg-good/45" style={{ left: at(from), width: at(to - from) }} /><span className="absolute -inset-y-1 w-1 -translate-x-1/2 bg-loss" style={{ left: at(reading) }} /></div>
      <p className="mt-1.5 text-sm">{text}</p>
    </div>
  )
}
