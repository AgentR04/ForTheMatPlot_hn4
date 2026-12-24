import { type FormEvent, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { type S, useApi, useSend } from '../api/client'
import { ago, day, kgFine, MATERIALS, type Material, materialColor, materialLabel, plural, ticks, today } from '../lib/format'
import { Button, Dialog, Empty, Failed, Field, fieldError, FormError, Loading, useToast } from '../ui/kit'
import { MassBar } from '../ui/MassBar'

type Pickup = S['PickupOut']
const number = (text: string) => { const v = Number(text); return text.trim() !== '' && Number.isFinite(v) ? v : null }

export default function Intake() {
  const [params, setParams] = useSearchParams()
  const waiting = useApi('/api/pickups', { query: { status: 'COLLECTED', limit: 200 } }, { refetchInterval: 30_000 })
  const asked = params.get('pickup')
  const gate = params.get('from') === 'gate'
  const loads = waiting.data ?? []
  const load = gate ? null : loads.find((p) => p.id === asked) ?? (asked ? null : loads[0] ?? null)
  const gone = !!asked && !!waiting.data && !load && !gate
  const scale = Math.max(...loads.map((p) => p.estimated_kg ?? 0), 1) * 1.15

  return (
    <div className="pb-16">
      <h1 className="sr-only">Weigh in a load</h1>
      {waiting.isError && !waiting.data ? <div className="gutter py-10"><Failed error={waiting.error} retry={() => waiting.refetch()} /></div>
        : !waiting.data ? <div className="gutter py-10"><Loading rows={4} label="Loading arrivals" /></div> : (
          <>
            <Weighbridge key={load?.id ?? 'gate'} load={load} />
            {gone && <p role="alert" className="gutter mt-4 font-semibold">{asked} is not waiting any more. It may already have been weighed in.</p>}
            <section className="gutter mt-10" aria-labelledby="arrivals">
              <div className="flex flex-wrap items-baseline justify-between gap-4"><h2 id="arrivals" className="head text-2xl">{loads.length ? `${plural(loads.length, 'load')} waiting at the gate` : 'No collected loads are waiting'}</h2>
                {load && <Button kind="quiet" onClick={() => setParams({ from: 'gate' })}>Weigh something bought at the gate</Button>}</div>
              {loads.length > 0 && (
                <ul className="ruled mt-3">
                  {loads.map((p) => (
                    <li key={p.id}>
                      <button type="button" aria-pressed={p.id === load?.id} onClick={() => { setParams({ pickup: p.id }); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
                        className="grid w-full items-center gap-x-8 gap-y-1.5 border-s-8 border-transparent py-3 ps-4 text-start hover:bg-plate aria-pressed:border-strap md:grid-cols-[15rem_1fr_13rem]">
                        <span><span className="font-semibold">{p.bin.name}</span><span className="block text-sm text-muted">{p.bin.id}, {p.material && materialLabel[p.material]}</span></span>
                        <span className="relative"><MassBar scale={scale} height={26} parts={[{ key: 'e', kg: p.estimated_kg ?? 0, kind: 'guess' }]} style={{ outline: 'none' }} label={`About ${kgFine(p.estimated_kg ?? 0)} kg`} />
                          <span className="num halo absolute left-3 top-1.5 text-lg">about {kgFine(p.estimated_kg ?? 0)} kg</span></span>
                        <span className="text-sm text-muted">{p.worker_name}, {p.collected_at && ago(p.collected_at)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <Rounds />
          </>
        )}
    </div>
  )
}

/** The indicator above the platform: one large reading, and what it means against the estimate. */
function Weighbridge({ load }: { load: Pickup | null }) {
  const send = useSend('post', '/api/batches')
  const vendors = useApi('/api/vendors')
  const navigate = useNavigate()
  const toast = useToast()
  const [text, setText] = useState('')
  const [material, setMaterial] = useState<Material | ''>(load?.material ?? '')
  const [vendorId, setVendorId] = useState(load?.bin.vendor_id ?? '')
  const vendor = vendors.data?.find((v) => v.id === vendorId)
  const weight = number(text)
  const sent = useRef(false)
  const real = weight !== null && weight > 0
  const estimate = load?.estimated_kg ?? null
  const scale = Math.max(estimate ?? 0, real ? weight : 0, estimate ? 0 : 100) * 1.08
  const marks = ticks(scale, 5)
  const at = (v: number) => `${(v / scale) * 100}%`

  let says = load ? `${load.worker_name} guessed ${kgFine(estimate ?? 0)} kg at ${load.bin.name}.` : 'Bought at the gate, so there is no scan at a bin to compare with.'
  let bad = false
  if (real && estimate) {
    const gap = weight - estimate
    if (weight < estimate * 0.65 && -gap > 10) { says = `${kgFine(-gap)} kg lighter than the guess. This will be flagged: ask what happened on the way.`; bad = true }
    else says = Math.abs(gap) < 0.05 ? 'Exactly what was guessed.' : `${kgFine(Math.abs(gap))} kg ${gap > 0 ? 'heavier' : 'lighter'} than the guess, which is normal.`
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // A second click can land before the button is disabled, and would record the load twice.
    if (sent.current) return
    sent.current = true
    const dirt = number(String(new FormData(event.currentTarget).get('dirt')))
    send.mutate({ body: {
      ...(load ? { pickup_id: load.id } : { vendor_id: vendorId }), material: material || null, intake_kg: Number(text), contamination_pct: dirt,
    } }, { onSuccess: (batch) => { toast(`${kgFine(batch.intake_kg)} kg weighed in as ${batch.id}`); navigate(`/batches/${batch.id}`) }, onError: () => { sent.current = false } })
  }
  return (
    <form onSubmit={submit} aria-label={load ? `Weigh in ${load.id}` : 'Weigh in a load bought at the gate'} className="on-bottle bg-bottle text-on-bottle">
      <div className="gutter grid gap-x-14 gap-y-7 pb-9 pt-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(17rem,1fr)]">
        <div className="min-w-0">
          <label htmlFor="weight" className="head block text-2xl"><span className="sr-only">Weight in kilograms. </span>{load ? load.bin.name : 'Bought at the gate'}</label>
          {/* The whole line is the field; the unit follows the last digit like a printed weight. */}
          <label htmlFor="weight" className="mt-3 flex cursor-text items-baseline gap-3 border-b-4 pb-3 border-on-bottle focus-within:border-strap">
            <input id="weight" autoFocus={!!load} value={text} onChange={(e) => setText(e.target.value)} type="number" inputMode="decimal" min="0.1" max="50000" step="0.1" required placeholder="0"
              aria-describedby="weight-says" aria-invalid={fieldError(send.error, 'intake_kg') ? true : undefined}
              style={{ width: `calc(${Math.max(text.length, 1)}ch + 0.12em)` }}
              className="weigh num num-hero max-w-[80%] bg-transparent pt-3 text-strap outline-none! placeholder:text-transparent placeholder:[-webkit-text-stroke:2px_rgb(255_255_255/0.45)]" />
            <span aria-hidden className="num num-xl">kg</span>
          </label>
          <div aria-hidden className="relative mt-5 h-16 bg-black/20" style={{ backgroundImage: 'linear-gradient(90deg, transparent calc(100% - 1px), rgb(255 255 255 / .22) 0)', backgroundSize: `${((marks[1] ?? scale) / scale) * 100}% 100%` }}>
            {real && <span className="mass-fill absolute inset-y-0 left-0 transition-[width] duration-300" style={{ width: `max(4px, ${at(weight)})`, background: materialColor(material || 'MIXED') }} />}
            {estimate !== null && <span className="absolute -inset-y-1.5 border-s-3 border-dashed border-on-bottle" style={{ left: at(estimate) }}><span className={`absolute top-3 bg-bottle px-1.5 text-sm font-semibold whitespace-nowrap ${estimate / scale > 0.7 ? 'right-2' : 'left-1.5'}`}>guess, {kgFine(estimate)}</span></span>}
          </div>
          <div aria-hidden className="tab relative h-5 text-sm text-on-bottle-muted">{marks.filter((t) => t / scale < 0.94).map((t) => <span key={t} className="absolute" style={{ left: at(t) }}>{kgFine(t)}</span>)}</div>
          <p id="weight-says" aria-live="polite" className={`mt-3 max-w-[60ch] text-lg font-semibold ${bad ? 'text-strap' : ''}`}>{fieldError(send.error, 'intake_kg') ?? says}</p>
        </div>
        <div className="weigh-side grid content-start gap-4">
          {load ? <p className="text-on-bottle-muted">{load.bin.id}, {load.bin.address}. From {vendor?.name ?? 'the bin’s vendor'}.{load.note && ` “${load.note}”`}</p>
            : <Field label="Vendor" error={fieldError(send.error, 'vendor_id')} hint={vendors.data && !vendors.data.some((v) => v.active) ? <>No vendor is set up yet. <Link className="link" to="/network">Add the first one</Link></> : undefined}>{(c) => <select {...c} required value={vendorId} onChange={(e) => setVendorId(e.target.value)} className="input"><option value="">Choose who brought it</option>{vendors.data?.filter((v) => v.active).map((v) => <option key={v.id} value={v.id}>{v.name}, {v.area}</option>)}</select>}</Field>}
          <Field label="Material" error={fieldError(send.error, 'material')}>{(c) => <select {...c} required value={material} onChange={(e) => setMaterial(e.target.value as Material)} className="input"><option value="">Choose what it is</option>{MATERIALS.map((m) => <option key={m} value={m}>{materialLabel[m]}</option>)}</select>}</Field>
          <Field label="Dirt, %" optional error={fieldError(send.error, 'contamination_pct')} hint={vendor && vendor.contamination_pct !== null ? `${vendor.name} usually brings ${kgFine(vendor.contamination_pct)}%.` : undefined}>{(c) => <input {...c} name="dirt" type="number" inputMode="decimal" min="0" max="100" step="0.1" className="input" />}</Field>
          <FormError error={send.error} fields={['intake_kg', 'vendor_id', 'material', 'contamination_pct']} />
          <Button type="submit" kind="strap" pending={send.isPending} className="justify-self-start">Weigh it in</Button>
        </div>
      </div>
    </form>
  )
}

/** Who is going where: the pickups already handed out, by day. */
function Rounds() {
  const assigned = useApi('/api/pickups', { query: { status: 'ASSIGNED', limit: 200 } })
  const cancel = useSend('post', '/api/pickups/{pickup_id}/cancel')
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const list = [...(assigned.data ?? [])].sort((a, b) => a.due_on.localeCompare(b.due_on))
  const days = [...new Set(list.map((p) => p.due_on))]
  return (
    <section className="gutter mt-14" aria-labelledby="rounds">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-ink pb-3"><h2 id="rounds" className="head text-2xl">Still to be collected</h2><Button onClick={() => setOpen(true)}>Send someone to a bin</Button></div>
      {assigned.isError ? <div className="mt-4"><Failed error={assigned.error} retry={() => assigned.refetch()} /></div> : !assigned.data ? <Loading rows={3} />
        : days.length === 0 ? <div className="mt-5"><Empty title="Nobody is out collecting"><p>Send someone to a bin and it appears on their phone.</p></Empty></div>
          : days.map((date) => (
            <div key={date} className="grid gap-x-8 border-b border-line py-3 md:grid-cols-[8rem_1fr]">
              <h3 className={`pt-2 font-semibold ${date < today() ? 'text-loss' : ''}`}>{date === today() ? 'Today' : day(date)}{date < today() && <span className="block text-sm">Overdue</span>}</h3>
              <ul>{list.filter((p) => p.due_on === date).map((p) => (
                <li key={p.id} className="grid grid-cols-[1fr_auto] items-center gap-x-6 sm:grid-cols-[14rem_1fr_auto]">
                  <span className="font-semibold">{p.worker_name}</span><span className="max-sm:row-start-2 max-sm:pb-2">{p.bin.name} <span className="text-muted">{p.bin.id}, {materialLabel[p.bin.material]}</span></span>
                  <Button kind="quiet" aria-label={`Cancel ${p.worker_name}’s pickup at ${p.bin.name}`} pending={cancel.isPending && cancel.variables.path?.pickup_id === p.id} onClick={() => cancel.mutate({ path: { pickup_id: p.id } }, { onSuccess: () => toast(`Cancelled. ${p.worker_name} no longer has ${p.bin.id}`), onError: (e) => toast(e.message) })}>Cancel</Button>
                </li>
              ))}</ul>
            </div>
          ))}
      <Dialog open={open} onClose={() => setOpen(false)} title="Send someone to a bin"><Assign assigned={list} done={() => setOpen(false)} /></Dialog>
    </section>
  )
}

function Assign({ assigned, done }: { assigned: S['PickupOut'][]; done: () => void }) {
  const [due, setDue] = useState(today)
  // A bin is collected once a day. Another day is still free.
  const taken = new Map(assigned.filter((p) => p.due_on === due).map((p) => [p.bin.id, p.worker_name]))
  const send = useSend('post', '/api/pickups')
  const bins = useApi('/api/bins')
  const users = useApi('/api/users')
  const toast = useToast()
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    send.mutate({ body: { bin_id: String(form.get('bin')), worker_id: Number(form.get('worker')), due_on: String(form.get('due')) } }, { onSuccess: (p) => { toast(`${p.worker_name} will collect from ${p.bin.name}`); done() } })
  }
  const failed = bins.error ?? users.error
  if (failed) return <Failed error={failed} retry={() => { void bins.refetch(); void users.refetch() }} />
  if (!bins.data || !users.data) return <Loading rows={3} />
  if (!bins.data.some((b) => b.active)) return <p>No bin is set up yet. <Link className="link" to="/network?show=bins">Add the first one</Link></p>
  const workers = users.data.filter((u) => u.role === 'worker' && u.active)
  if (!workers.length) return <p>No field worker has an account yet. <Link className="link" to="/network?show=accounts">Add one</Link></p>
  return (
    <form onSubmit={submit} className="grid gap-4">
      <Field label="Day" error={fieldError(send.error, 'due_on')}>{(c) => <input {...c} name="due" type="date" required min={today()} value={due} onChange={(e) => setDue(e.target.value)} className="input" />}</Field>
      <Field label="Bin" error={fieldError(send.error, 'bin_id')}>{(c) => <select {...c} name="bin" required defaultValue="" className="input"><option value="" disabled>Choose a bin</option>{bins.data.filter((b) => b.active).map((b) => <option key={b.id} value={b.id} disabled={taken.has(b.id)}>{b.id}, {b.name} ({taken.has(b.id) ? `${taken.get(b.id)} is going` : materialLabel[b.material]})</option>)}</select>}</Field>
      <Field label="Who" error={fieldError(send.error, 'worker_id')}>{(c) => <select {...c} name="worker" required defaultValue="" className="input"><option value="" disabled>Choose a worker</option>{workers.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>}</Field>
      <FormError error={send.error} fields={['bin_id', 'worker_id', 'due_on']} />
      <Button type="submit" kind="strap" pending={send.isPending} className="justify-self-start">Send them</Button>
    </form>
  )
}
