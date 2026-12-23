import { type CSSProperties, useState } from 'react'
import { Link } from 'react-router'
import { type S, useApi, useSend } from '../api/client'
import { ago, day, dayShort, materialColor, materialLabel, pct, plural, shortId } from '../lib/format'
import { useWidth } from '../lib/useSize'
import { Button, Empty, Failed, FormError, Loading, useToast } from '../ui/kit'

type Rates = { precision: number; recall: number; false_alarm_rate: number }
type Info = { version: string; trained_at: string; source: string; rows: { fit: number; calibrate: number; test: number }
  yield: { mae_model: number; mae_material_average: number; interval_target: number; interval_coverage: number }
  faults: { rules: Rates; forest: Rates; together: Rates } }
type Audit = { started_at: string; trigger: string; batches_checked: number; findings: { kind: string; batch_id: string | null; text: string }[] }

export default function Model() {
  const status = useApi('/api/models')
  if (status.isPending) return <div className="gutter py-8"><Loading /></div>
  if (status.isError) return <div className="gutter py-8"><Failed error={status.error} retry={() => status.refetch()} /></div>
  const { recent, drift_note, drifting } = status.data
  const info = status.data.info as Info | null
  const inside = recent.filter((p) => p.actual >= p.low && p.actual <= p.high).length
  return (
    <div className="gutter py-8">
      {recent.length > 0 ? <>
        <h1><span className="num num-hero block">{inside}<span className="text-muted"> of {recent.length}</span></span><span className="head mt-5 block max-w-[34ch] text-2xl">recent batches came out inside the range the model gave before processing</span></h1>
        <p className={`mt-3 max-w-prose text-lg ${drifting ? 'font-semibold text-loss' : 'text-muted'}`}>{info && `It aims for ${Math.round(info.yield.interval_target * 100)} in 100. `}{drift_note}</p>
        <Yields points={recent} />
      </> : <Empty title="No predictions to compare yet">Each processed batch adds one: what the model expected, and what came out.</Empty>}

      <div className="mt-16 grid gap-x-16 gap-y-14 lg:grid-cols-2">
        {info ? <Trained info={info} /> : <Empty title="No model has been trained">Run <span className="code">python -m app.ml train</span> on the server. Until then, batches are checked by rules only.</Empty>}
        <div className="grid content-start gap-14"><Auditor last={status.data.last_audit as Audit | null} /><Services /></div>
      </div>
    </div>
  )
}

const TOP = 20, LEFT = 44, HEIGHT = 380, FOOT = 30
/** One column for each batch: the promised range as an open bracket, the result as a solid mark. */
function Yields({ points }: { points: S['YieldPoint'][] }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [over, setOver] = useState<number | null>(null)
  // On a phone, sixty columns are too thin to read.
  const shown = points.slice(-Math.max(12, Math.floor((width - LEFT) / 16)))
  const low = Math.floor(Math.min(...shown.map((p) => Math.min(p.low, p.actual))) / 10) * 10
  const y = (v: number) => TOP + ((100 - v) / (100 - low)) * (HEIGHT - TOP - FOOT)
  const step = (width - LEFT) / shown.length
  const bar = Math.min(step * 0.66, 22)
  const p = over === null ? null : shown[over]
  return (
    <figure className="mt-8">
      <figcaption className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
        <span className="flex items-center gap-2"><span aria-hidden className="h-5 w-3.5 border border-muted bg-well" />Expected range</span>
        <span className="flex items-center gap-2"><span aria-hidden className="h-1.5 w-4 bg-ink" />What came out</span>
        <span className="flex items-center gap-2"><span aria-hidden className="h-1.5 w-4 bg-loss" />Outside the range</span>
      </figcaption>
      <div ref={ref} className="relative mt-2" onMouseLeave={() => setOver(null)}>
        {width > 0 && <svg width={width} height={HEIGHT} role="img" aria-label={`Share of weight kept in processing for the last ${shown.length} batches, against the predicted range. ${shown.filter((q) => q.actual < q.low || q.actual > q.high).length} fell outside.`}>
          {Array.from({ length: (100 - low) / 10 + 1 }, (_, i) => low + i * 10).map((v) => <g key={v}><line x1={LEFT} x2={width} y1={y(v)} y2={y(v)} stroke="var(--line)" /><text x={0} y={y(v) + 5} fill="var(--muted)" fontSize="14">{v}%</text></g>)}
          {shown.map((q, i) => {
            const x = LEFT + step * i + step / 2, out = q.actual < q.low || q.actual > q.high
            return (
              <g key={`${q.batch_id}${q.at}`} opacity={over === null || over === i ? 1 : 0.4}>
                <rect x={x - bar / 2} width={bar} y={y(q.high)} height={Math.max(y(q.low) - y(q.high), 2)} fill="var(--well)" stroke="var(--muted)" />
                {out && <line x1={x} x2={x} y1={y(q.actual)} y2={y(q.actual < q.low ? q.low : q.high)} stroke="var(--loss)" strokeWidth="1.5" strokeDasharray="3 3" />}
                <rect x={x - bar / 2 - 1} width={bar + 2} y={y(q.actual) - 3} height={6} fill={out ? 'var(--loss)' : 'var(--ink)'} />
                <rect x={x - step / 2} width={step} y={0} height={HEIGHT} fill="transparent" onMouseEnter={() => setOver(i)} />
              </g>)
          })}
          {[0, shown.length - 1].map((i) => shown[i] && <text key={i} x={i ? width : LEFT} y={HEIGHT - 4} textAnchor={i ? 'end' : 'start'} fill="var(--muted)" fontSize="14">{dayShort(shown[i].at)}</text>)}
        </svg>}
      </div>
      <p className="min-h-12 text-lg" aria-hidden={!p}>{p ? <><span className="mass-fill me-2 inline-block size-3" style={{ background: materialColor(p.material) }} /><strong>{materialLabel[p.material]} {shortId(p.batch_id)}</strong> was expected to keep {pct(p.low)} to {pct(p.high)} and kept {pct(p.actual)}.</> : <span className="text-muted">Point at a batch to read it.</span>}</p>
      <details className="mt-2"><summary className="link inline-block min-h-11 py-2">Show these figures as a table</summary>
        <div className="max-h-96 overflow-auto" tabIndex={0} role="region" aria-label="Predictions and results"><table className="data"><thead><tr><th>Batch</th><th>Processed</th><th className="r">Expected</th><th className="r">Kept</th></tr></thead>
          <tbody>{[...points].reverse().map((q) => <tr key={`${q.batch_id}${q.at}`}><td><Link className="link" to={`/batches/${q.batch_id}`}>{materialLabel[q.material]} {shortId(q.batch_id)}</Link></td><td>{day(q.at)}</td><td className="r">{pct(q.low)} to {pct(q.high)}</td><td className={`r font-semibold ${q.actual < q.low || q.actual > q.high ? 'text-loss' : ''}`}>{pct(q.actual)}</td></tr>)}</tbody></table></div>
      </details>
    </figure>
  )
}

function Trained({ info }: { info: Info }) {
  const { together, rules } = info.faults
  const hundred = (v: number) => Math.round(v * 100)
  const worst = Math.max(info.yield.mae_model, info.yield.mae_material_average)
  return (
    <section>
      <h2 className="head text-2xl">What it was trained on</h2>
      <p className="mt-3 max-w-prose">{info.source === 'simulated runs'
        ? <><strong>Simulated runs, not real ones.</strong> No real plant’s records were available, so these test figures show that the method works on data like the simulator’s. Judge it by the chart above, and retrain once this plant has 400 processed batches of its own.</>
        : 'This plant’s own records.'} Trained {day(info.trained_at)} on {plural(info.rows.fit, 'run')}, tested on {info.rows.test} it had not seen.</p>
      <h3 className="head mt-8 text-xl">Average miss when predicting yield</h3>
      <dl className="mt-3 grid gap-2">{([['The model', info.yield.mae_model, 'var(--ink)'], ['Guessing the material’s average', info.yield.mae_material_average, 'var(--m-mixed)']] as const).map(([name, v, color]) => (
        <div key={name}><dt className="text-sm">{name}</dt><dd className="flex items-center gap-3"><span aria-hidden className="mass-fill h-7" style={{ width: `${(v / worst) * 70}%`, background: color }} /><span className="num text-xl">{v}</span><span className="text-sm text-muted">points</span></dd></div>))}</dl>
      <h3 className="head mt-8 text-xl">Finding faults</h3>
      <Hundred found={hundred(together.recall)} rules={hundred(rules.recall)} />
      <p className="mt-3 max-w-prose">Of 100 planted faults, the rules find {hundred(rules.recall)} and the pattern model adds {hundred(together.recall) - hundred(rules.recall)}. About {100 - hundred(together.precision)} in 100 flags turn out to be harmless.</p>
    </section>
  )
}
function Hundred({ found, rules }: { found: number; rules: number }) {
  const style: CSSProperties = { gridTemplateColumns: 'repeat(25, minmax(0, 1fr))' }
  return (
    <div role="img" aria-label={`${found} of 100 faults found`} className="mt-3 grid max-w-md gap-1" style={style}>
      {Array.from({ length: 100 }, (_, i) => <span key={i} className={`mass-fill aspect-square ${i < rules ? 'bg-ink' : i < found ? 'bg-strap' : 'border border-muted'}`} />)}
    </div>
  )
}

function Auditor({ last }: { last: Audit | null }) {
  const run = useSend('post', '/api/audit')
  const toast = useToast()
  return (
    <section>
      <h2 className="head text-2xl">The night watch</h2>
      <p className="mt-3 max-w-prose text-muted">Every few hours the server recalculates every batch’s chain and every seal, and looks for work that has stalled.</p>
      <Button className="mt-4" pending={run.isPending} onClick={() => run.mutate({}, { onSuccess: () => toast('Check finished') })}>Check everything now</Button>
      <FormError error={run.error} />
      {last ? <>
        <p className="mt-5 font-semibold">{plural(last.batches_checked, 'batch', 'batches')} checked {ago(last.started_at)}. {last.findings.length ? `${plural(last.findings.length, 'thing')} to look at.` : 'Nothing wrong.'}</p>
        {last.findings.length > 0 && <ul className="ruled mt-3">{last.findings.slice(0, 12).map((f, i) => (
          <li key={i} className={`py-2.5 ${f.kind === 'tampered' || f.kind === 'seal' ? 'font-semibold text-loss' : ''}`}>{f.batch_id && <><Link className="link code" to={`/batches/${f.batch_id}`}>{shortId(f.batch_id)}</Link> </>}{f.text}</li>))}</ul>}
      </> : <p className="mt-5 text-muted">It has not run yet on this server.</p>}
    </section>
  )
}

function Services() {
  const system = useApi('/api/system')
  if (!system.data) return null
  const s = system.data
  const rows: [string, boolean, string][] = [
    ['Language model', s.assistant === 'model', s.assistant === 'model' ? `${s.assistant_model} helps read messages the rules cannot.` : 'Not running. The assistant reads by rules, and still works.'],
    ['WhatsApp', s.whatsapp, s.whatsapp ? 'Connected.' : 'Not connected. It needs a WhatsApp Business account, set on the server.'],
    ['Yield model', s.yield_model, s.yield_model ? 'Loaded.' : 'Not trained.'],
  ]
  return (
    <section>
      <h2 className="head text-2xl">What is connected</h2>
      <ul className="ruled mt-4">{rows.map(([name, on, text]) => (
        <li key={name} className="grid grid-cols-[1rem_8rem_1fr] items-baseline gap-3 py-2.5"><span aria-hidden className={`size-3 self-center ${on ? 'bg-good' : 'border-2 border-muted'}`} /><span className="font-semibold">{name}</span><span className="text-muted">{text}</span></li>))}</ul>
    </section>
  )
}
