import { Download, Printer } from 'lucide-react'
import { useState } from 'react'
import { type S, useApi, useSend } from '../api/client'
import { useUser } from '../app/session'
import { co2e, kg, kgFine, materialColor, materialLabel, month, monthsAgo, pct, plural, today } from '../lib/format'
import { Button, Dialog, Failed, Field, fieldError, FormError, Loading, useToast } from '../ui/kit'
import { Sealed } from './trade/Sealed'

/** Quoted, and never starting with a character a spreadsheet would run as a formula. */
export const csvCell = (value: unknown) => {
  const text = String(value ?? '')
  return `"${(/^[=+\-@\t\r]/.test(text) && typeof value === 'string' ? `'${text}` : text).replaceAll('"', '""')}"`
}

function download(epr: S['EprOut']) {
  const head = ['Batch', 'Material', 'Grade', 'Weight (kg)', 'CO2e avoided (kg)', 'Trust score', 'Buyer', 'Sealed at', 'Passport']
  const rows = epr.entries.map((r) => [r.batch_id, materialLabel[r.material], r.grade, r.kg, r.co2e_kg, r.trust_score, r.buyer, r.sealed_at, `${location.origin}/passport/${r.batch_id}`])
  const url = URL.createObjectURL(new Blob(['\ufeff' + [head, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `epr-${epr.from_month}-to-${epr.to_month}.csv` })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function Reports() {
  const manager = useUser().role === 'manager'
  const [from, setFrom] = useState(monthsAgo(2)), [to, setTo] = useState(monthsAgo(0))
  const wrong = !from || !to ? 'Choose both months.' : from > to ? 'The first month must not be after the last.' : null
  const epr = useApi('/api/epr', { query: { from_month: from, to_month: to } }, { enabled: !wrong, keep: true })
  const carbon = useApi('/api/carbon')
  const [target, setTarget] = useState(false)
  return (
    <div className="gutter py-8">
      <div className="no-print flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="grid grid-cols-2 items-end gap-4">
          <Field label="From">{(c) => <input {...c} type="month" value={from} max={monthsAgo(0)} onChange={(e) => setFrom(e.target.value)} className="input w-full sm:w-44" />}</Field>
          <Field label="To">{(c) => <input {...c} type="month" value={to} max={monthsAgo(0)} onChange={(e) => setTo(e.target.value)} className="input w-full sm:w-44" />}</Field>
          {wrong && <p role="alert" className="col-span-2 font-semibold text-loss">{wrong}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button disabled={!epr.data?.batches} onClick={() => epr.data && download(epr.data)}><Download aria-hidden className="size-5" />Download as CSV</Button>
          <Button disabled={!epr.data} onClick={() => print()}><Printer aria-hidden className="size-5" />Print</Button>
        </div>
      </div>

      {epr.isPending && !wrong ? <Loading /> : epr.isError ? <div className="mt-8"><Failed error={epr.error} retry={() => epr.refetch()} /></div> : epr.data && !wrong && (
        <>
          <h1 className="mt-10"><span className="num num-hero block">{kg(epr.data.total_kg)}<small>kg</small></span>
            <span className="head mt-5 block text-2xl">recycled and sold, {epr.data.from_month === epr.data.to_month ? month(epr.data.from_month, true) : `${month(epr.data.from_month, true)} to ${month(epr.data.to_month, true)}`}</span></h1>
          <p className="mt-2 text-lg text-muted">{plural(epr.data.batches, 'sealed batch', 'sealed batches')}{epr.data.average_trust !== null && `, average trust ${epr.data.average_trust} of 100`}. Only batches with a passport are counted.</p>
          <Targets materials={epr.data.materials} edit={manager ? () => setTarget(true) : undefined} />
        </>
      )}
      {carbon.isError ? <div className="mt-14"><Failed error={carbon.error} retry={() => carbon.refetch()} /></div> : carbon.data && <Carbon data={carbon.data} />}
      {epr.data && epr.data.entries.length > 0 && !wrong && (
        <section className="mt-14"><h2 className="head mb-4 text-2xl">Every batch in this report</h2><Sealed rows={epr.data.entries} /></section>
      )}
      <Dialog open={target} onClose={() => setTarget(false)} title="Set a yearly target"><TargetForm done={() => setTarget(false)} /></Dialog>
    </div>
  )
}

/** Weight sold against target, all on one kilogram scale. The gap to the target is left open, not filled in. */
function Targets({ materials, edit }: { materials: S['EprMaterial'][]; edit?: () => void }) {
  const scale = Math.max(...materials.map((m) => Math.max(m.dispatched_kg, m.target_kg ?? 0)), 1) * 1.02
  const at = (v: number) => `${(v / scale) * 100}%`
  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-baseline justify-between gap-4"><h2 className="head text-2xl">Against the targets for this period</h2>{edit && <Button kind="quiet" onClick={edit} className="no-print -ms-2.5 sm:ms-0">Set a target</Button>}</div>
      <ul className="mt-5 grid gap-6">{materials.map((m) => {
        const short = m.target_kg ? m.target_kg - m.dispatched_kg : 0
        // The figure stands clear of both the bar and the target mark; inside the bar when they fill the row.
        const end = Math.max(m.dispatched_kg, m.target_kg ?? 0), full = end / scale > 0.8
        const spot = !full ? { left: `calc(${at(end)} + 0.6rem)` }
          : m.dispatched_kg / scale > 0.3 ? { right: `calc(100% - ${at(m.dispatched_kg)} + 0.6rem)`, color: 'var(--steel)', textShadow: 'none' } : { left: `calc(${at(m.dispatched_kg)} + 0.6rem)` }
        return (
          <li key={m.material} className="grid items-center gap-x-8 gap-y-2 md:grid-cols-[13rem_minmax(0,1fr)]">
            <div><p className="font-semibold">{materialLabel[m.material]}</p>
              <p className={`text-sm ${short > 0 ? 'text-loss' : 'text-muted'}`}>{!m.target_kg ? 'No target set' : short > 0 ? `${kgFine(short)} kg short, ${pct((m.dispatched_kg / m.target_kg) * 100)} done` : short < 0 ? `Met, ${kgFine(-short)} kg over` : 'Met exactly'}</p></div>
            <div className="relative h-11" role="img" aria-label={`${kgFine(m.dispatched_kg)} kg sold${m.target_kg ? `, target ${kgFine(m.target_kg)} kg` : ''}`}>
              {!!m.target_kg && <span className="absolute inset-y-0 left-0 border-2 border-dashed border-muted" style={{ width: at(m.target_kg) }} />}
              <span className="mass-fill absolute inset-y-0 left-0" style={{ width: `max(3px, ${at(m.dispatched_kg)})`, background: materialColor(m.material) }} />
              {!!m.target_kg && <span className="absolute -inset-y-1.5 w-1 bg-ink" style={{ left: `calc(${at(m.target_kg)} - 4px)` }} />}
              <span className="num halo absolute top-1/2 -translate-y-1/2 text-[1.6rem]" style={spot}>{kgFine(m.dispatched_kg)}</span>
            </div>
          </li>)
      })}</ul>
      <p className="mt-4 text-sm text-muted">The upright mark is the target. Yearly targets are divided evenly over the months chosen.</p>
    </section>
  )
}

function Carbon({ data }: { data: S['CarbonOut'] }) {
  const total = co2e(data.total_co2e_kg)
  const top = Math.max(...data.months.map((m) => m.co2e_kg), 1)
  const rows = data.by_material as { material: S['Material']; label: string; co2e_kg: number; kg: number }[]
  return (
    <section className="on-bottle -mx-[clamp(1rem,3.2vw,3rem)] mt-16 bg-bottle py-12 text-on-bottle">
      <div className="gutter grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <h2><span className="num num-hero block">{total.value}<small>{total.unit}</small></span><span className="head mt-5 block text-2xl">of CO₂e avoided since the plant started</span></h2>
          <p className="mt-4 max-w-prose text-on-bottle-muted">About what {Math.round(data.equivalents.tree_years ?? 0).toLocaleString('en-IN')} trees take up in a year, or {Math.round(data.equivalents.petrol_car_km ?? 0).toLocaleString('en-IN')} km in a petrol car.</p>
          <table className="data mt-8 [&_td]:border-white/20! [&_th]:border-on-bottle! [&_th]:text-on-bottle-muted!">
            <thead><tr><th>Material</th><th className="r">Sold</th><th className="r">Avoided for each kg</th><th className="r">CO₂e avoided</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.material}><td className="font-semibold">{r.label}</td><td className="r">{kg(r.kg)} kg</td><td className="r">{data.factors[r.material]} kg</td><td className="r font-semibold">{kg(r.co2e_kg)} kg</td></tr>)}</tbody>
          </table>
          <p className="mt-3 text-sm text-on-bottle-muted">Indicative factors compared with new material. They are not certified; use your assessor’s factors for a formal claim.</p>
        </div>
        <div className="flex min-h-80 flex-col">
          <h3 className="head text-xl">Month by month</h3>
          <ol className="mt-4 flex flex-1 items-stretch gap-2">{data.months.map((m) => {
            const v = co2e(m.co2e_kg)
            return (
              <li key={m.month} className="flex min-w-0 max-w-32 flex-1 flex-col justify-end">
                <span className="num text-[clamp(1.1rem,2.2vw,2rem)]">{v.value}<small>{v.unit === 'kg' ? 'kg' : 't'}</small></span>
                <span aria-hidden className="relative mt-2 min-h-0" style={{ flex: `0 1 ${(m.co2e_kg / top) * 80}%` }}><span className="mass-fill absolute inset-0 bg-on-bottle-muted" /></span>
                <span className="mt-2 text-sm">{month(m.month)}</span>
              </li>)
          })}</ol>
        </div>
      </div>
    </section>
  )
}

function TargetForm({ done }: { done: () => void }) {
  const save = useSend('put', '/api/epr/targets')
  const toast = useToast()
  const year = Number(today().slice(0, 4))
  return (
    <form className="grid gap-4" onSubmit={(e) => {
      e.preventDefault()
      const f = new FormData(e.currentTarget)
      save.mutate({ body: { year: Number(f.get('year')), material: f.get('material') as S['Material'], target_kg: Number(f.get('kg')) } }, { onSuccess: () => { toast('Target saved'); done() } })
    }}>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Material">{(c) => <select {...c} name="material" className="input">{Object.entries(materialLabel).filter(([m]) => m !== 'MIXED').map(([m, l]) => <option key={m} value={m}>{l}</option>)}</select>}</Field>
        <Field label="Year">{(c) => <select {...c} name="year" defaultValue={year} className="input">{[year - 1, year, year + 1].map((y) => <option key={y}>{y}</option>)}</select>}</Field>
      </div>
      <Field label="Target for the whole year, in kg" error={fieldError(save.error, 'target_kg')}>{(c) => <input {...c} name="kg" type="number" min={1} step="any" required inputMode="decimal" className="input input-kg" />}</Field>
      <FormError error={save.error} fields={['target_kg']} />
      <Button type="submit" kind="strap" pending={save.isPending} className="justify-self-start">Save target</Button>
    </form>
  )
}
