import { useState } from 'react'
import { type S, useApi, useSend } from '../../api/client'
import { useLocked } from '../../app/session'
import { ago, kg, materialLabel, rupees, shortId } from '../../lib/format'
import { Button, Empty, Failed, Field, fieldError, FormError, Loading, useToast } from '../../ui/kit'
import { MassBar, Swatch } from '../../ui/MassBar'

type Lot = S['LotOut']
const ASKED: Record<S['RequestStatus'], string> = { OPEN: 'You asked for this. The plant has not answered yet.', ACCEPTED: 'Yours', DECLINED: 'The plant declined your last request.', WITHDRAWN: 'You withdrew your last request.' }

export default function Lots() {
  const lots = useApi('/api/lots', {}, { refetchInterval: 60_000 })
  const [all, setAll] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  if (lots.isPending) return <div className="gutter py-8"><Loading /></div>
  if (lots.isError) return <div className="gutter py-8"><Failed error={lots.error} retry={() => lots.refetch()} /></div>
  const fits = lots.data.filter((l) => l.fit && !l.fit.blocked_reason).sort((a, b) => (b.fit?.score ?? 0) - (a.fit?.score ?? 0) || b.kg - a.kg)
  const others = lots.data.filter((l) => !l.fit || l.fit.blocked_reason)
  const shown = all ? [...fits, ...others] : fits
  const total = fits.reduce((sum, l) => sum + l.kg, 0)
  const scale = Math.max(...shown.map((l) => l.kg), 1)
  return (
    <div className="gutter py-8">
      <h1><span className="num num-hero block">{kg(total)}<small>kg</small></span><span className="head mt-5 block text-2xl">ready now, of the kind you buy</span></h1>
      {fits.length === 0 && <div className="mt-8"><Empty title="Nothing here fits you right now">New lots appear as soon as the plant grades them.</Empty></div>}
      <ul className="ruled mt-10">{shown.map((lot) => <Row key={lot.batch_id} lot={lot} scale={scale} open={open === lot.batch_id} toggle={() => setOpen(open === lot.batch_id ? null : lot.batch_id)} />)}</ul>
      {others.length > 0 && <Button kind="quiet" className="mt-4" onClick={() => setAll(!all)}>{all ? 'Show only what fits' : `Show ${others.length} that do not fit`}</Button>}
    </div>
  )
}

function Row({ lot, scale, open, toggle }: { lot: Lot; scale: number; open: boolean; toggle: () => void }) {
  const blocked = lot.fit?.blocked_reason
  const asked = lot.my_request === 'OPEN'
  return (
    <li className={open ? 'bg-plate' : ''}>
      <div className="grid items-center gap-x-8 gap-y-3 py-5 lg:grid-cols-[9rem_minmax(0,1fr)_17rem_10rem]" style={open ? { paddingInline: '1rem' } : undefined}>
        <p className={`num text-[2.6rem] ${blocked ? 'text-muted' : ''}`}>{kg(lot.kg)}<small>kg</small></p>
        <div>
          <MassBar height={30} scale={scale} parts={[{ key: 'm', kg: lot.kg, kind: 'material', material: lot.material }]} label={`${kg(lot.kg)} kg of ${materialLabel[lot.material]}`} style={blocked ? { opacity: 0.45 } : undefined} />
          <p className="mt-2 text-sm text-muted">{shortId(lot.batch_id)}, graded {ago(lot.ready_since)}, trust {lot.trust_score} of 100</p>
        </div>
        <div>
          <p className="flex items-center gap-2 text-lg font-semibold"><Swatch material={lot.material} />{materialLabel[lot.material]}, grade {lot.grade}</p>
          <p className="text-muted">{blocked ?? (lot.ask_price_per_kg ? `${rupees(lot.ask_price_per_kg)} a kg, ${rupees(Math.round(lot.ask_price_per_kg * lot.kg))} in all` : 'Price on request')}</p>
        </div>
        <div className="lg:text-end">{!blocked && !asked && <Button kind={open ? 'plain' : 'strap'} aria-expanded={open} onClick={toggle}>{open ? 'Close' : 'Ask to buy'}</Button>}</div>
        {lot.my_request && !blocked && <p className="font-semibold lg:col-start-2 lg:col-span-3">{ASKED[lot.my_request]}</p>}
      </div>
      {open && <Ask lot={lot} done={toggle} />}
    </li>
  )
}

function Ask({ lot, done }: { lot: Lot; done: () => void }) {
  const send = useSend('post', '/api/requests')
  const toast = useToast()
  const locked = useLocked()
  const [offer, setOffer] = useState(lot.ask_price_per_kg ? String(lot.ask_price_per_kg) : '')
  const [note, setNote] = useState('')
  const price = Number(offer)
  const gap = lot.ask_price_per_kg && price > 0 ? price - lot.ask_price_per_kg : 0
  return (
    <form className="grid gap-x-12 gap-y-6 px-4 pb-6 lg:grid-cols-2" noValidate onSubmit={(e) => {
      e.preventDefault()
      send.mutate({ body: { batch_id: lot.batch_id, offer_per_kg: offer ? price : null, note: note || null } }, { onSuccess: () => { toast('Request sent to the plant'); done() } })
    }}>
      <div className="grid content-start gap-4">
        <Field label="Your offer for each kg" optional error={fieldError(send.error, 'offer_per_kg')} hint={gap ? `${rupees(Math.abs(gap))} ${gap < 0 ? 'below' : 'above'} the asking price` : lot.ask_price_per_kg ? 'The asking price' : undefined}>
          {(c) => <span className="relative block"><span aria-hidden className="num absolute start-3 top-1/2 -translate-y-1/2 text-[1.9rem]">₹</span><input {...c} type="number" inputMode="decimal" min={0} step="any" value={offer} onChange={(e) => setOffer(e.target.value)} className="input input-kg ps-10" /></span>}
        </Field>
        <Field label="Note for the plant" optional hint={locked ? 'Notes are not kept in this shared demo.' : 'For example, when you can collect it.'} error={fieldError(send.error, 'note')}>{(c) => <textarea {...c} rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className="input" />}</Field>
        <FormError error={send.error} fields={['offer_per_kg', 'note']} />
        <div className="flex flex-wrap items-center gap-5"><Button type="submit" kind="strap" pending={send.isPending}>Send request</Button>{price > 0 && <p><span className="num text-xl">{rupees(Math.round(price * lot.kg))}</span> for {kg(lot.kg)} kg</p>}</div>
        <p className="text-sm text-muted">This is not a payment. If the plant accepts, it sells you the batch and seals its passport.</p>
      </div>
      <div>
        <p className="head text-xl">Fits you {lot.fit?.score} of 100</p>
        <ul className="ruled mt-3">{(lot.fit?.factors as { label: string; points: number; reason: string }[] | undefined)?.map((f) => (
          <li key={f.label} className="grid grid-cols-[6rem_1fr_2.5rem] items-center gap-3 py-2"><span className="font-semibold">{f.label}</span><span className="text-sm text-muted">{f.reason}</span><span className="tab text-end font-semibold">{f.points}</span></li>))}</ul>
      </div>
    </form>
  )
}
