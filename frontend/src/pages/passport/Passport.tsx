import { Check as Tick, CircleHelp, Printer, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { type S, useApi } from '../../api/client'
import { co2e, dateTime, day, kg, kgExact, materialLabel, pct, shortId } from '../../lib/format'
import { BaleTag, Fact } from '../../ui/BaleTag'
import { Journey, Loss, Step } from '../../ui/Journey'
import { Button, Failed, Field, Loading } from '../../ui/kit'
import { Qr } from '../../ui/Qr'
import { Public } from './Public'
import { type Body, type Check, forge, verify } from './verify'

const STEP: Record<S['EventType'], string> = {
  COLLECTED: 'Collected', RECEIVED: 'Weighed in at the plant', SEGREGATED: 'Sorted', SPLIT_FROM: 'Became its own batch',
  PROCESSED: 'Processed', GRADED: 'Graded', DISPATCHED: 'Sold and sealed',
}

export default function Passport() {
  const { id = '' } = useParams()
  const passport = useApi('/api/passports/{batch_id}', { path: { batch_id: id } })
  return (
    <Public>
      {passport.isPending ? <div className="gutter py-10"><Loading label="Fetching the passport" /></div>
        : passport.isError ? (
          <div className="gutter py-14">
            {passport.error.status === 404
              ? <><h1 className="head text-2xl">No passport for {id}</h1><p className="mt-3 max-w-prose text-muted">A passport is issued when a batch is sold. Check the number on the tag. If it is right, this bale has not been sealed by the plant.</p><Link to="/verify" className="btn mt-6">Try another number</Link></>
              : <Failed error={passport.error} retry={() => passport.refetch()} />}
          </div>
        ) : <Document key={passport.data.batch_id} passport={passport.data} />}
    </Public>
  )
}

function Document({ passport }: { passport: S['PassportOut'] }) {
  const original = useMemo(() => JSON.parse(passport.payload) as Body, [passport.payload])
  const [fake, setFake] = useState<number | null>(null)
  const text = fake === null ? passport.payload : forge(passport.payload, fake)
  const body = useMemo(() => JSON.parse(text) as Body, [text])
  const [checks, setChecks] = useState<Check[]>([])
  const [shown, setShown] = useState(0)

  useEffect(() => {
    let live = true
    void verify(passport, text).then((result) => { if (live) setChecks(result) })
    return () => { live = false }
  }, [passport, text])
  // The seal checks itself one step at a time on arrival, so a reader can follow what is being proved.
  useEffect(() => {
    if (!checks.length || shown >= checks.length) return
    const wait = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 420
    const timer = setTimeout(() => setShown((n) => n + 1), wait)
    return () => clearTimeout(timer)
  }, [checks, shown])

  const done = checks.length > 0 && shown >= checks.length
  const failed = done && checks.some((c) => c.ok === false)
  const unsure = done && !failed && checks.some((c) => c.ok === null)
  const { entered_kg, dispatched_kg } = body.mass
  const scale = Math.max(entered_kg, dispatched_kg)
  const saved = co2e(body.co2e_avoided_kg)

  return (
    <article className="gutter grid gap-x-14 gap-y-10 py-10 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <div className="-mt-2 grid content-start justify-items-center gap-6 lg:sticky lg:top-8 lg:self-start lg:justify-items-start">
        <BaleTag material={body.material} code={body.batch_id} title={shortId(body.batch_id)}
          foot={<Qr text={location.href.split('?')[0] ?? ''} label={`Code that opens the passport of ${body.batch_id}`} className="mt-4 w-28" />}>
          <dl>
            <Fact name="Weight">{kgExact(dispatched_kg)}</Fact><Fact name="Grade">{body.grade}</Fact>
            <Fact name="Plant">{body.plant}</Fact><Fact name="Buyer">{body.buyer}</Fact><Fact name="Sealed">{day(body.sealed_at)}</Fact>
          </dl>
        </BaleTag>
        <Button className="no-print" onClick={() => print()}><Printer aria-hidden className="size-5" />Print this passport</Button>
      </div>

      <div className="min-w-0">
        {body.demo && <p className="mb-6 border-s-6 border-strap ps-4">Example data. The plant and its weights are simulated; the seal and these checks are real.</p>}
        <section aria-label="Seal checks">
          <h2 aria-live="polite" className={`num num-xl max-w-[14ch] whitespace-normal! ${failed ? 'text-loss' : ''}`}>
            {!done ? 'Checking the seal' : failed && fake !== null ? 'Caught. Your copy does not pass' : failed ? 'Do not trust this record' : unsure ? 'Not fully checked' : 'Nobody has changed this record'}
          </h2>
          <ol className="mt-8 grid gap-x-10 sm:grid-cols-2">
            {(checks.length ? checks : [null, null, null, null]).map((check, i) => {
              const ready = check !== null && i < shown
              return (
                <li key={check?.key ?? i} className="grid min-h-24 grid-cols-[2.75rem_1fr] gap-3 border-t border-line py-4">
                  {/* Each passed check fastens one strap. */}
                  <span aria-hidden className={`grid h-11 w-11 place-items-center transition-colors duration-200 ${!ready ? 'bg-well' : check.ok ? 'bg-strap text-on-strap' : check.ok === false ? 'bg-loss text-steel' : 'border-2 border-muted text-muted'}`}>
                    {ready && (check.ok ? <Tick strokeWidth={3} /> : check.ok === false ? <X strokeWidth={3} /> : <CircleHelp />)}
                  </span>
                  <span className={ready ? '' : 'invisible'}>
                    <span className="block font-semibold"><span className="sr-only">{check?.ok ? 'Passed: ' : check?.ok === false ? 'Failed: ' : 'Not checked: '}</span>{check?.title}</span>
                    <span className="mt-0.5 block text-sm text-muted [overflow-wrap:anywhere]">{check?.detail}</span>
                  </span>
                </li>
              )
            })}
          </ol>
        </section>

        <section aria-labelledby="try" className="no-print mt-6 bg-well p-5 sm:p-6">
          <div className="grid items-center gap-x-12 gap-y-4 md:grid-cols-[1fr_auto]">
          <div>
            <h3 id="try" className="head text-2xl">Try to forge it</h3>
            <p className="mt-2 max-w-prose text-muted">Suppose someone sells this bale as heavier than it is. Write your own weight on the passport. Only the copy on your screen changes.</p>
            {fake !== null && <Button className="mt-4" onClick={() => setFake(null)}>Put the real weight back</Button>}
          </div>
            <Field label="Say it weighed this much" className="w-60" hint={fake === null ? 'Change it and watch the checks.' : `The plant wrote ${kgExact(original.mass.dispatched_kg)}.`}>
              {(c) => <span className="relative block"><input {...c} type="number" inputMode="decimal" min={0} step="any" className="input input-kg pe-12" value={fake ?? original.mass.dispatched_kg}
                onChange={(e) => { const n = e.target.valueAsNumber; setFake(Number.isFinite(n) && n >= 0 && n !== original.mass.dispatched_kg ? n : null) }} /><span aria-hidden className="absolute bottom-4 end-4 text-muted">kg</span></span>}
            </Field>
          </div>
        </section>

        <section aria-label="Weight" className="mt-12">
          <h3 className="head mb-4 text-2xl">What happened to the weight</h3>
          <Journey label="Weight through processing" scale={scale}>
            <Step weight={entered_kg} scale={scale} material={body.material} title={`${materialLabel[body.material]} went into processing`} />
            <Loss from={entered_kg} to={dispatched_kg} scale={scale} material={body.material} why="lost in processing" />
            <Step weight={dispatched_kg} scale={scale} material={body.material} sealed={done && !failed} tall title={`Sold to ${body.buyer}`} detail={`Grade ${body.grade}`} />
          </Journey>
          <p className="mt-6 max-w-prose text-lg">Using this instead of new material avoids about <strong>{saved.value} {saved.unit} of CO₂e</strong>, counting {body.co2e_factor} kg for each kg. The factor is indicative and not certified.</p>
        </section>

        <section className="mt-12">
          <h3 className="head mb-3 text-2xl">Every recorded step</h3>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Recorded steps">
            <table className="data min-w-140">
              <thead><tr><th>Step</th><th>When</th><th className="r">Weight after</th><th>Fingerprint</th></tr></thead>
              <tbody>{body.steps.map((s) => (
                <tr key={s.hash}>
                  <td className="font-semibold">{STEP[s.type]}{s.place && ` at ${s.place}`}{s.batch_id !== body.batch_id && <span className="block text-sm font-normal text-muted">as {s.batch_id}</span>}</td>
                  <td>{dateTime(s.at)}</td>
                  <td className="r">{s.output_kg === null ? '' : `${s.estimated ? 'about ' : ''}${kg(s.output_kg)} kg`}{s.reject_kg ? <span className="block text-sm text-loss">{kg(s.reject_kg)} kg rejected</span> : null}</td>
                  <td className="code font-normal" title={s.hash}>{s.hash.slice(0, 10)}…</td>
                </tr>))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-12 grid gap-10 md:grid-cols-2">
          <div>
            <h3 className="head text-2xl">Trust score <span className="num">{body.trust.score}</span><span className="text-muted"> of 100</span></h3>
            <ul className="ruled mt-4">{body.trust.factors.map((f) => (
              <li key={f.key} className="py-2.5"><span className="flex justify-between gap-4 font-semibold"><span>{f.label}</span><span className="tab">{f.points} of {f.out_of}</span></span><span className="block text-sm text-muted">{f.reason}</span></li>))}
            </ul>
          </div>
          <div>
            <h3 className="head text-2xl">Flags on the way</h3>
            {body.checks.length ? <ul className="ruled mt-4">{body.checks.map((c, i) => (
              <li key={i} className="flex justify-between gap-4 py-2.5"><span className="font-semibold">{c.label}</span><span className="text-muted">{c.status === 'DISMISSED' ? 'Reviewed, found harmless' : c.status === 'CONFIRMED' ? 'Reviewed, confirmed' : 'Minor, not reviewed'}</span></li>))}</ul>
              : <p className="mt-4 text-muted">The plant’s checks raised none. Loss in processing was {pct(body.mass.loss_pct)}.</p>}
            <h3 className="head mt-10 text-xl">What this cannot show</h3>
            <p className="mt-2 max-w-prose text-muted">These checks prove that the record was not edited after it was written. They cannot prove that the plant weighed honestly in the first place.</p>
          </div>
        </section>
      </div>
    </article>
  )
}
