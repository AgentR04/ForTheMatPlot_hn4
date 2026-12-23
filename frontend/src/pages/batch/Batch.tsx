import { Printer } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Link, useParams } from 'react-router'
import { type S, useApi } from '../../api/client'
import { co2e, dateTime, day, kgFine as kg, kgExact, type Material, materialColor, materialLabel, pct, rupees, shortId, statusLabel } from '../../lib/format'
import { BaleTag, Fact } from '../../ui/BaleTag'
import { Journey, Loss, Step } from '../../ui/Journey'
import { Button, Failed, Loading } from '../../ui/kit'
import { MassBar } from '../../ui/MassBar'
import { Qr } from '../../ui/Qr'
import { FlagAtStep } from './Flag'
import { methodLabel, NextStep } from './NextStep'

type Batch = S['BatchDetail']
type Output = { material: Material; kg: number }

export default function BatchPage() {
  const { id = '' } = useParams()
  const query = useApi('/api/batches/{batch_id}', { path: { batch_id: id } })
  if (query.isError && !query.data) return <div className="gutter py-10"><Failed error={query.error} retry={() => query.refetch()} /><p className="mt-6"><Link className="link" to="/batches">All batches</Link></p></div>
  if (!query.data) return <div className="gutter py-10"><Loading rows={6} label="Loading the batch" /></div>
  return <Detail key={id} batch={query.data} />
}

function Detail({ batch }: { batch: Batch }) {
  const config = useApi('/api/config')
  // Steps recorded while this page is open are marked, so the change is easy to find.
  const [seen] = useState(batch.events.length)
  const sealed = batch.status === 'DISPATCHED'
  const scale = Math.max(batch.intake_kg, ...batch.events.flatMap((e) => [e.input_kg ?? 0, e.output_kg ?? 0]))
  const parent = batch.family.find((f) => f.id === batch.parent_id)
  const carbon = batch.co2e_kg === null ? null : co2e(batch.co2e_kg)
  return (
    <div className="gutter grid gap-x-12 gap-y-8 pb-16 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <div>
        <div className="lg:sticky lg:top-14">
          <BaleTag material={batch.material} code={batch.id} title={shortId(batch.id)} foot={sealed && (
            <div className="mt-4">
              <Qr text={`${config.data?.public_url ?? location.origin}/passport/${batch.id}`} label={`QR code for the passport of ${batch.id}`} className="w-full max-w-40" />
              <div className="no-print mt-3 flex flex-wrap gap-2">
                <Link className="btn btn-strap" to={`/passport/${batch.id}`}>Open passport</Link>
                <Button kind="quiet" onClick={() => window.print()}><Printer aria-hidden className="size-4" />Print tag</Button>
              </div>
            </div>
          )}>
            <dl>
              <Fact name="Now">{statusLabel[batch.status]}</Fact>
              <Fact name="From">{batch.vendor_name}</Fact>
              <Fact name={batch.parent_id ? 'Sorted out' : 'Came in'}>{day(batch.created_at)}</Fact>
              {batch.contamination_pct !== null && <Fact name="Dirt">{pct(batch.contamination_pct)}</Fact>}
              {batch.grade && <Fact name="Grade">{batch.grade === 'REJECT' ? 'Rejected' : batch.grade}</Fact>}
              {batch.ask_price_per_kg !== null && !sealed && <Fact name="Asking">{rupees(batch.ask_price_per_kg)} a kg</Fact>}
              {batch.partner_name && <Fact name="Buyer">{batch.partner_name}</Fact>}
              {carbon && <Fact name="CO₂e avoided">{carbon.value} {carbon.unit}</Fact>}
              <Fact name="Trust"><a href="#trust" className="link">{batch.trust_score} of 100</a></Fact>
            </dl>
          </BaleTag>
        </div>
      </div>
      <div className="no-print min-w-0 lg:pt-2">
        {batch.chain_problem && <p role="alert" className="mb-6 border-s-8 border-loss bg-loss-wash p-4 text-lg font-semibold">The ledger for this batch has been altered. {batch.chain_problem}</p>}
        {parent && <p className="mb-4">Sorted out of <Link className="link" to={`/batches/${parent.id}`}>{parent.id}</Link>, a load of {kg(parent.kg)} kg.</p>}
        <Journey scale={scale} label="Weight of this batch at each step">
          {rows(batch, scale, seen)}
          {batch.next_step && <NextStep key={batch.next_step} batch={batch} scale={scale} onDone={() => {}} />}
        </Journey>
        <Trust batch={batch} />
        {batch.family.length > 1 && <Family batch={batch} />}
        <Ledger events={batch.events} />
      </div>
    </div>
  )
}

function rows(batch: Batch, scale: number, seen: number): ReactNode[] {
  const out: ReactNode[] = []
  const received = batch.events.find((e) => e.type === 'RECEIVED')?.data.material
  let material = typeof received === 'string' ? (received as Material) : batch.material
  const children = batch.family.filter((f) => f.parent_id === batch.id)
  const placed = new Set<number>()
  for (const e of batch.events) {
    const key = `${e.type}-${e.seq}`, weight = e.output_kg ?? e.input_kg ?? 0
    const who = <span className={e.seq > seen ? 'just-changed' : ''}>{e.actor_name}, {dateTime(e.at)}</span>
    const step = { weight, scale, detail: who }
    switch (e.type) {
      case 'COLLECTED': out.push(<Step key={key} {...step} material={material} guess title={`Estimated at ${typeof e.data.bin_name === 'string' ? e.data.bin_name : 'the bin'}`} />); break
      case 'RECEIVED': out.push(<Step key={key} {...step} material={material} title="Weighed in" />); break
      case 'SPLIT_FROM': out.push(<Step key={key} {...step} material={material} title="Sorted out" />); break
      case 'SEGREGATED': {
        const outputs = (e.data.outputs as Output[] | undefined) ?? []
        out.push(<Loss key={`${key}-loss`} from={e.input_kg ?? 0} to={weight} scale={scale} material={material} why="lost in sorting" />)
        if (children.length) out.push(<Split key={key} outputs={outputs} members={children} scale={scale} total={weight} detail={who} />)
        else {
          material = outputs[0]?.material ?? material
          out.push(<Step key={key} {...step} material={material} title={`Sorted, all ${materialLabel[material]}`} />)
        }
        break
      }
      case 'PROCESSED': {
        const input = e.input_kg ?? 0, p = batch.prediction
        const low = p ? (input * p.low_pct) / 100 : 0, high = p ? (input * p.high_pct) / 100 : 0
        out.push(<Loss key={`${key}-loss`} from={input} to={weight} scale={scale} material={material} why="lost in processing" />)
        out.push(<Step key={key} {...step} material={material} title={`${methodLabel[String(e.data.method)] ?? 'Processed'}${e.duration_min ? `, ${Math.round(e.duration_min)} min` : ''}`}
          band={p ? { low, high, label: weight < low || weight > high ? `Expected ${kg(low)} to ${kg(high)} kg` : 'Expected range' } : undefined} />)
        break
      }
      case 'GRADED':
        out.push(e.data.grade === 'REJECT'
          ? <Loss key={key} from={weight} to={0} scale={scale} material={material} why="rejected at grading" />
          : <Step key={key} {...step} material={material} title={`Graded ${String(e.data.grade)}${typeof e.data.purity_pct === 'number' ? `, ${pct(e.data.purity_pct)} pure` : ''}`} />)
        break
      case 'DISPATCHED':
        out.push(<Step key={key} {...step} material={material} sealed tall title={`Sealed for ${batch.partner_name ?? 'the buyer'}${typeof e.data.vehicle === 'string' ? `, on ${e.data.vehicle}` : ''}`} />)
    }
    for (const flag of batch.anomalies.filter((a) => a.created_at === e.at)) { placed.add(flag.id); out.push(<FlagAtStep key={`flag-${flag.id}`} flag={flag} />) }
  }
  for (const flag of batch.anomalies) if (!placed.has(flag.id)) out.push(<FlagAtStep key={`flag-${flag.id}`} flag={flag} />)
  return out
}

function Split({ outputs, members, scale, total, detail }: { outputs: Output[]; members: S['FamilyMember'][]; scale: number; total: number; detail: ReactNode }) {
  return (
    <li className="journey-row">
      <div className="py-3 pe-3 sm:pe-6"><p className="num text-[1.9rem] sm:text-[3.1rem]">{kg(total)}<small>kg</small></p><p className="mt-1.5 font-semibold leading-tight">Sorted into {outputs.length} batches</p><div className="mt-0.5 text-sm text-muted">{detail}</div></div>
      <div className="min-w-0">
        <div aria-hidden className="flex h-26">{outputs.map((o) => <span key={o.material} className="mass-fill" style={{ width: `${(o.kg / scale) * 100}%`, background: materialColor(o.material), boxShadow: 'inset -3px 0 0 var(--steel)' }} />)}</div>
        <ul className="mt-3 grid gap-x-6 gap-y-4 pb-4 sm:grid-cols-2 xl:grid-cols-4">
          {outputs.map((o) => {
            const child = members.find((c) => c.material === o.material)
            return (
              <li key={o.material} className="border-t-6 pt-3" style={{ borderColor: materialColor(o.material) }}>
                <p><span className="num num-md">{kg(o.kg)}<small>kg</small></span> {materialLabel[o.material]}</p>
                {child && <p className="mt-1 text-sm"><Link className="link" to={`/batches/${child.id}`}>{child.id}</Link><br />{statusLabel[child.status]}</p>}
              </li>
            )
          })}
        </ul>
      </div>
    </li>
  )
}

/** One bar, a hundred points long. Each factor owns its share; the points it missed are left empty. */
function Trust({ batch }: { batch: Batch }) {
  return (
    <section className="mt-14 scroll-mt-20" id="trust" aria-labelledby="trust-title">
      <h2 id="trust-title" className="head text-2xl">Why it scores {batch.trust_score} out of 100</h2>
      <div className="mt-4 grid gap-x-1 gap-y-5 sm:flex">
        {batch.trust_factors.map((f) => (
          <div key={f.key} className="min-w-0" style={{ flex: `${f.out_of} 1 0` }}>
            <div className="h-7 bg-well"><div className={`h-full ${f.points / f.out_of < 0.5 ? 'bg-loss' : 'bg-ink'}`} style={{ width: `${(f.points / f.out_of) * 100}%` }} /></div>
            <p className="mt-2 pe-3 font-semibold leading-tight">{f.label}</p><p>{f.points} of {f.out_of}</p>
            <p className="mt-1 pe-3 text-sm text-muted">{f.reason}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

function Family({ batch }: { batch: Batch }) {
  const scale = Math.max(...batch.family.map((f) => f.kg))
  const inOrder = [...batch.family].sort((a, b) => Number(!!a.parent_id) - Number(!!b.parent_id) || b.kg - a.kg)
  return (
    <section className="mt-14" aria-labelledby="family">
      <h2 id="family" className="head text-2xl">Everything from the same load</h2>
      {/* Only the names are indented: every bar starts at the same zero, so they compare. */}
      <ul className="mt-3">{inOrder.map((f) => (
        <li key={f.id} className="grid grid-cols-[11rem_1fr] items-center gap-4 sm:grid-cols-[15rem_1fr_8.5rem]">
          <span className={`py-2 ${f.parent_id ? 'ms-3 border-s-2 border-ink ps-4' : ''}`}>{f.id === batch.id ? <b className="text-sm sm:text-base">{f.id}</b> : <Link className="link text-sm sm:text-base" to={`/batches/${f.id}`}>{f.id}</Link>}<br /><span className="text-sm text-muted">{materialLabel[f.material]}, {kg(f.kg)} kg</span></span>
          <MassBar scale={scale} parts={[{ key: f.id, kg: f.kg, kind: 'material', material: f.material }]} sealed={f.status === 'DISPATCHED'} label={`${kg(f.kg)} kg`} />
          <span className="max-sm:hidden">{statusLabel[f.status]}</span>
        </li>
      ))}</ul>
    </section>
  )
}

function Ledger({ events }: { events: S['EventOut'][] }) {
  return (
    <details className="mt-12">
      <summary className="py-2 text-lg font-semibold">Ledger entries and their fingerprints</summary>
      <p className="max-w-[65ch] text-muted">Each fingerprint is made from the entry’s own facts and the entry before it. Change an old weight and every later fingerprint stops matching.</p>
      <div className="mt-3 overflow-x-auto"><table className="data">
        <thead><tr><th>Step</th><th>When</th><th className="r">In</th><th className="r">Out</th><th>Fingerprint</th></tr></thead>
        <tbody>{events.map((e) => <tr key={e.seq}><td>{e.seq}. {e.type.toLowerCase().replace('_', ' ')}</td><td className="whitespace-nowrap">{dateTime(e.at)}</td><td className="r whitespace-nowrap">{e.input_kg === null ? '' : kgExact(e.input_kg)}</td><td className="r whitespace-nowrap">{e.output_kg === null ? '' : kgExact(e.output_kg)}</td><td className="min-w-60 break-all text-sm">{e.hash}</td></tr>)}</tbody>
      </table></div>
    </details>
  )
}
