import { type FormEvent, type ReactNode, useState } from 'react'
import { Link } from 'react-router'
import { type S, useApi, useSend } from '../../api/client'
import { ago, kgFine as kg, MATERIALS, type Material, materialColor, materialLabel, pct, rupees } from '../../lib/format'
import { Loss, Step } from '../../ui/Journey'
import { Button, Failed, Field, fieldError, FormError, Loading, useToast } from '../../ui/kit'

type Batch = S['BatchDetail']
type StepProps = { batch: Batch; scale: number; onDone: () => void }
type Method = NonNullable<S['ProcessIn']['method']>
const number = (text: string) => { const v = Number(text); return text.trim() !== '' && Number.isFinite(v) ? v : null }

/** The next action sits at the end of the silhouette, where it will happen. */
export function NextStep(props: StepProps) {
  switch (props.batch.next_step) {
    case 'segregate': return <Sort {...props} />
    case 'process': return <Process {...props} />
    case 'grade': return <GradeStep {...props} />
    case 'dispatch': return <Dispatch {...props} />
    default: return null
  }
}

function Controls({ title, children, onSubmit }: { title: string; children: ReactNode; onSubmit: (e: FormEvent<HTMLFormElement>) => void }) {
  return <li className="border-t-4 border-ink pt-5"><form onSubmit={onSubmit} aria-label={title} className="grid gap-5">{children}</form></li>
}
const Verdict = ({ children, bad }: { children: ReactNode; bad?: boolean }) => (
  <p aria-live="polite" className={`max-w-[60ch] text-lg font-semibold leading-snug ${bad ? 'text-loss' : ''}`}>{children}</p>
)

const METHODS: [Method, string][] = [['WASH_SHRED', 'Washed and shredded'], ['SHRED', 'Shredded'], ['BALE', 'Pressed into bales'], ['MELT', 'Melted'], ['REFINE', 'Refined'], ['DISMANTLE', 'Taken apart']]
export const methodLabel = Object.fromEntries(METHODS) as Record<string, string>
const USUAL_METHOD: Record<Material, Method> = { PET: 'WASH_SHRED', HDPE: 'WASH_SHRED', CARDBOARD: 'BALE', ALUMINIUM: 'MELT', OIL: 'REFINE', EWASTE: 'DISMANTLE', MIXED: 'SHRED' }

/** Says what a processing weight would mean, before it is saved. */
export function judgeOutput(output: number | null, input: number, p: S['PredictionOut'] | null): { text: string; bad: boolean } {
  const low = p ? (input * p.low_pct) / 100 : 0, high = p ? (input * p.high_pct) / 100 : 0
  if (output === null || output <= 0) return { bad: false, text: p ? `Batches like this usually come out between ${kg(low)} and ${kg(high)} kg.` : 'Type what the scale read after processing.' }
  const kept = pct((output / input) * 100)
  if (output > input * 1.5) return { bad: true, text: `${kg(output)} kg cannot come out of ${kg(input)} kg. Check the reading.` }
  if (output > input) return { bad: true, text: `That is ${kg(output - input)} kg more than went in. Processing cannot add weight, so this may be flagged.` }
  if (p && output < low - 0.05) return { bad: true, text: `${kept} kept. That is ${kg(low - output)} kg below the lightest result expected. Read the scale again before you save.` }
  if (p && output > high + 0.05) return { bad: false, text: `${kept} kept, which is ${kg(output - high)} kg better than expected.` }
  return { bad: false, text: p ? `${kept} kept, inside the range expected.` : `${kept} kept.` }
}

function Process({ batch, scale, onDone }: StepProps) {
  const send = useSend('post', '/api/batches/{batch_id}/process')
  const [text, setText] = useState('')
  const input = batch.current_kg, p = batch.prediction, output = number(text)
  const real = output !== null && output > 0
  const shown = real ? output : p ? (input * p.yield_pct) / 100 : input * 0.9
  const verdict = judgeOutput(output, input, p)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    send.mutate({ path: { batch_id: batch.id }, body: { output_kg: Number(text), duration_min: number(String(form.get('minutes'))), method: form.get('method') as Method } }, { onSuccess: onDone })
  }
  return (
    <>
      <Loss from={input} to={Math.min(shown, scale)} scale={scale} material={batch.material} why={real ? 'would be lost' : 'likely to be lost'} />
      <Step weight={shown} scale={scale} material={batch.material} title={real ? 'If you save this' : 'Likely after processing'} guess={!real}
        band={p ? { low: (input * p.low_pct) / 100, high: (input * p.high_pct) / 100, label: 'Expected range' } : undefined} />
      <Controls title="Record processing" onSubmit={submit}>
        <div className="grid items-end gap-5 sm:grid-cols-[13rem_minmax(0,16rem)_9rem]">
          <Field label="Weight after, kg" error={fieldError(send.error, 'output_kg')}>
            {(c) => <input {...c} value={text} onChange={(e) => setText(e.target.value)} type="number" inputMode="decimal" min="0.1" step="0.1" required className="input input-kg" />}
          </Field>
          <Field label="What was done">{(c) => <select {...c} name="method" defaultValue={USUAL_METHOD[batch.material]} className="input">{METHODS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>}</Field>
          <Field label="Minutes" optional error={fieldError(send.error, 'duration_min')}>{(c) => <input {...c} name="minutes" type="number" inputMode="numeric" min="1" max="10000" className="input" />}</Field>
        </div>
        <Verdict bad={verdict.bad}>{verdict.text}</Verdict>
        <FormError error={send.error} fields={['output_kg', 'duration_min']} />
        <Button type="submit" kind="strap" pending={send.isPending} className="justify-self-start">Record processing</Button>
      </Controls>
    </>
  )
}

const PILES = MATERIALS.filter((m) => m !== 'MIXED')
function Sort({ batch, scale, onDone }: StepProps) {
  const send = useSend('post', '/api/batches/{batch_id}/segregate')
  const [weights, setWeights] = useState<Partial<Record<Material, string>>>({})
  const [rejectText, setReject] = useState('')
  const input = batch.current_kg
  const outputs = PILES.map((m) => ({ material: m, kg: number(weights[m] ?? '') ?? 0 })).filter((o) => o.kg > 0)
  const reject = Math.max(number(rejectText) ?? 0, 0)
  const sorted = outputs.reduce((t, o) => t + o.kg, 0)
  const gap = input - sorted - reject
  const started = sorted > 0 || reject > 0
  const width = (v: number) => `${Math.min((v / scale) * 100, 100)}%`
  const bad = started && (gap < -input * 0.02 || gap > input * 0.1)
  const verdict = !started ? `Weigh each pile. With the rejects they should come to ${kg(input)} kg.`
    : gap < -input * 0.02 ? `That is ${kg(-gap)} kg more than went in. Sorting cannot add weight, so this will be flagged.`
      : gap > input * 0.1 ? `${kg(gap)} kg is not accounted for yet. Saved like this, it will be flagged.`
        : gap > 0.05 ? `${kg(gap)} kg unweighed, which is within what sorting normally sheds.` : 'Every kilogram is accounted for.'
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (outputs.length) send.mutate({ path: { batch_id: batch.id }, body: { outputs, reject_kg: reject } }, { onSuccess: onDone })
  }
  return (
    <>
      <li className="journey-row">
        <div className="py-3 pe-3 sm:pe-6"><p className="num text-[1.9rem] sm:text-[3.1rem]">{kg(sorted)}<small>kg</small></p><p className="mt-1.5 font-semibold leading-tight">sorted into {outputs.length || 'no'} {outputs.length === 1 ? 'pile' : 'piles'}</p></div>
        <div className="relative flex min-h-26 overflow-hidden pt-2" aria-hidden>
          {outputs.map((o) => <span key={o.material} className="mass-fill shrink-0 transition-[width] duration-300" style={{ width: width(o.kg), background: materialColor(o.material), boxShadow: 'inset -3px 0 0 var(--steel)' }} />)}
          {reject > 0 && <span className="hatch-loss shrink-0 transition-[width] duration-300" style={{ width: width(reject) }} />}
          {gap > 0.05 && <span className="hatch-guess shrink-0 transition-[width] duration-300" style={{ width: width(gap) }} />}
        </div>
      </li>
      <Controls title="Record sorting" onSubmit={submit}>
        <fieldset>
          <legend className="mb-3 font-semibold">Weight of each pile, kg</legend>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 2xl:grid-cols-7">
            {PILES.map((m) => <Field key={m} label={materialLabel[m]}>{(c) => <input {...c} type="number" inputMode="decimal" min="0.1" step="0.1" value={weights[m] ?? ''} onChange={(e) => setWeights({ ...weights, [m]: e.target.value })} className="input input-kg text-[1.9rem]!" style={{ borderBottomWidth: 8, borderBottomColor: materialColor(m) }} />}</Field>)}
            <Field label="Rejected" error={fieldError(send.error, 'reject_kg')}>{(c) => <input {...c} type="number" inputMode="decimal" min="0" step="0.1" value={rejectText} onChange={(e) => setReject(e.target.value)} className="input input-kg text-[1.9rem]!" style={{ borderBottomWidth: 8, borderBottomColor: 'var(--loss)' }} />}</Field>
          </div>
        </fieldset>
        <Verdict bad={bad}>{verdict}</Verdict>
        <FormError error={send.error} fields={['reject_kg']} />
        <Button type="submit" kind="strap" pending={send.isPending} disabled={!outputs.length} className="justify-self-start">Record sorting</Button>
      </Controls>
    </>
  )
}

const GRADES: [S['Grade'], string][] = [['A', 'Clean, one colour'], ['B', 'Light marks'], ['C', 'Usable, mixed colour'], ['REJECT', 'Cannot be sold']]
function GradeStep({ batch, scale, onDone }: StepProps) {
  const send = useSend('post', '/api/batches/{batch_id}/grade')
  const [grade, setGrade] = useState<S['Grade'] | null>(null)
  const [price, setPrice] = useState('')
  const perKg = number(price), rejected = grade === 'REJECT'
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!grade) return
    const purity = number(String(new FormData(event.currentTarget).get('purity') ?? ''))
    send.mutate({ path: { batch_id: batch.id }, body: { grade, purity_pct: purity, ask_price_per_kg: rejected ? null : perKg } }, { onSuccess: onDone })
  }
  return (
    <>
      {grade && (rejected ? <Loss from={batch.current_kg} to={0} scale={scale} material={batch.material} why="thrown away" />
        : <Step weight={batch.current_kg} scale={scale} material={batch.material} title={`Grade ${grade}, ready to sell`}>
            {perKg !== null && perKg > 0 && <p className="absolute bottom-3 left-4 bg-steel px-2.5 pb-1 pt-2"><span className="num num-md">{rupees(Math.round(perKg * batch.current_kg))}</span> <span className="text-sm">at your asking price</span></p>}
          </Step>)}
      <Controls title="Record the grade" onSubmit={submit}>
        <fieldset>
          <legend className="mb-2 font-semibold">What grade is it?</legend>
          <div className="grid max-w-3xl grid-cols-2 border-2 border-ink sm:grid-cols-4">
            {GRADES.map(([value, text]) => (
              <label key={value} className="relative cursor-pointer px-4 py-3 not-first:border-line has-checked:bg-ink has-checked:text-steel has-focus-visible:outline-3 has-focus-visible:outline-offset-2 sm:not-first:border-s-2">
                <input type="radio" name="grade" required checked={grade === value} onChange={() => setGrade(value)} className="absolute inset-0 cursor-pointer opacity-0" />
                <span className="num block pt-1 text-[2.6rem]">{value === 'REJECT' ? 'Reject' : value}</span><span className="mt-1.5 block text-sm">{text}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {!rejected && (
          <div className="grid gap-5 sm:grid-cols-[13rem_13rem]">
            <Field label="Asking price, ₹ a kg" optional error={fieldError(send.error, 'ask_price_per_kg')}>{(c) => <input {...c} value={price} onChange={(e) => setPrice(e.target.value)} type="number" inputMode="decimal" min="0.01" step="0.01" className="input" />}</Field>
            <Field label="Purity, %" optional error={fieldError(send.error, 'purity_pct')}>{(c) => <input {...c} name="purity" type="number" inputMode="decimal" min="0" max="100" step="0.1" className="input" />}</Field>
          </div>
        )}
        {rejected && <Verdict bad>All {kg(batch.current_kg)} kg will be counted as lost. This cannot be undone.</Verdict>}
        <FormError error={send.error} fields={['ask_price_per_kg', 'purity_pct']} />
        <Button type="submit" kind="strap" pending={send.isPending} disabled={!grade} className="justify-self-start">{rejected ? 'Reject this batch' : 'Record the grade'}</Button>
      </Controls>
    </>
  )
}

function Dispatch({ batch, scale, onDone }: StepProps) {
  const send = useSend('post', '/api/batches/{batch_id}/dispatch')
  const decline = useSend('post', '/api/requests/{request_id}/decline')
  const toast = useToast()
  const matches = useApi('/api/batches/{batch_id}/matches', { path: { batch_id: batch.id } })
  const requests = useApi('/api/requests', { query: { batch_id: batch.id } })
  const [partner, setPartner] = useState<string | null>(null)
  const blocking = batch.anomalies.find((a) => a.status === 'OPEN' && a.severity === 'HIGH')
  const asked = (id: string) => requests.data?.find((r) => r.status === 'OPEN' && r.partner_id === id)
  const able = (matches.data ?? []).filter((m) => !m.blocked_reason).sort((a, b) => Number(!!asked(b.partner_id)) - Number(!!asked(a.partner_id)) || b.score - a.score)
  const unable = (matches.data ?? []).filter((m) => m.blocked_reason)
  const chosen = able.find((m) => m.partner_id === partner)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!partner) return
    const vehicle = String(new FormData(event.currentTarget).get('vehicle')).trim()
    send.mutate({ path: { batch_id: batch.id }, body: { partner_id: partner, vehicle: vehicle || null } }, { onSuccess: onDone })
  }
  if (blocking) {
    return <li className="border-t-4 border-ink pt-5"><p className="head text-2xl">This batch cannot leave yet</p><p className="mt-1 max-w-[60ch]">A serious flag is waiting for review. <a className="link" href={`#flag-${blocking.id}`}>Go to the flag</a></p></li>
  }
  return (
    <>
      {chosen && <Step weight={batch.current_kg} scale={scale} material={batch.material} title={`Strapped for ${chosen.name}`} detail={`${chosen.city}, ${Math.round(chosen.distance_km)} km`} sealed />}
      <Controls title="Sell this batch" onSubmit={submit}>
        {matches.isError ? <Failed error={matches.error} retry={() => matches.refetch()} /> : !matches.data ? <Loading rows={3} label="Finding buyers" /> : (
          <fieldset className="min-w-0">
            <legend className="head mb-3 text-2xl">{able.length ? 'Who is it going to?' : 'No buyer takes this lot'}</legend>
            {!able.length && <p className="max-w-[60ch] text-muted">Every buyer rules it out for the reasons below. Add a buyer or change their limits on the <Link to="/network" className="link">network page</Link>.</p>}
            <div className="ruled">
              {able.map((m) => {
                const request = asked(m.partner_id)
                return (
                  <div key={m.partner_id} className="has-checked:bg-plate sm:flex sm:items-center">
                    <label className="relative grid flex-1 cursor-pointer grid-cols-[4.8rem_1fr] items-center gap-x-4 gap-y-1 py-3 has-focus-visible:outline-3 xl:grid-cols-[4.8rem_minmax(12rem,2fr)_3fr]">
                      <input type="radio" name="partner" required checked={partner === m.partner_id} onChange={() => setPartner(m.partner_id)} className="absolute inset-0 cursor-pointer opacity-0" />
                      <span className={`num border-s-8 ps-3 pt-1.5 text-[2.4rem] ${partner === m.partner_id ? 'border-strap' : 'border-line'}`}><span className="sr-only">Fit </span>{m.score}</span>
                      <span><span className="block text-lg font-semibold leading-tight">{m.name}</span><span className="text-muted">{m.city}, {Math.round(m.distance_km)} km</span></span>
                      <span className="text-sm max-xl:col-start-2">
                        {request ? <span className="font-semibold">Asked for it {ago(request.created_at)}{request.offer_per_kg ? `, offering ${rupees(request.offer_per_kg)} a kg, ${rupees(Math.round(request.offer_per_kg * batch.current_kg))} in all` : ''}.{request.note && ` “${request.note}”`}</span>
                          : (m.factors as { reason: string }[]).filter((f) => !f.reason.includes('from the plant')).map((f) => f.reason).join(' ')}
                      </span>
                    </label>
                    {request && <Button kind="quiet" pending={decline.isPending} onClick={() => decline.mutate({ path: { request_id: request.id } }, { onSuccess: () => toast(`Declined ${m.name}’s request`), onError: (e) => toast(e.message) })}>Decline</Button>}
                  </div>
                )
              })}
            </div>
            {unable.length > 0 && <details className="mt-2"><summary className="py-2 font-semibold">Why {unable.length} {able.length ? 'other ' : ''}{unable.length === 1 ? 'buyer is' : 'buyers are'} ruled out</summary><ul className="grid gap-1 pb-2">{unable.map((m) => <li key={m.partner_id}><span className="font-semibold">{m.name}.</span> <span className="text-muted">{m.blocked_reason}</span></li>)}</ul></details>}
          </fieldset>
        )}
        {able.length > 0 && <Field label="Vehicle number" optional className="max-w-52" error={fieldError(send.error, 'vehicle')}>{(c) => <input {...c} name="vehicle" maxLength={20} autoCapitalize="characters" className="input" />}</Field>}
        <FormError error={send.error} fields={['vehicle']} />
        {able.length > 0 && <div className="flex flex-wrap items-center gap-4"><Button type="submit" kind="strap" pending={send.isPending} disabled={!partner}>Seal and send</Button><p className="max-w-[46ch] text-sm text-muted">Sealing signs the record. It cannot be edited afterwards, and anyone with the tag can check it.</p></div>}
      </Controls>
    </>
  )
}
