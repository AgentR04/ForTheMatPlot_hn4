import { Check, LocateFixed, LocateOff } from 'lucide-react'
import QrScanner from 'qr-scanner'
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { type S, useApi } from '../api/client'
import { useUser } from '../app/session'
import { MATERIALS, kg, materialColor, type Material } from '../lib/format'
import { Button, Field } from '../ui/kit'
import { useCopy } from './copy'
import { binFrom, enqueue, flush, remembered } from './queue'

type Bin = S['BinOut']
type Place = { lat: number; lng: number; accuracy_m: number }

export default function Scan() {
  const { t } = useCopy()
  const [params, setParams] = useSearchParams()
  const bins = remembered('bins', useApi('/api/bins').data)
  const [saved, setSaved] = useState<{ bin: Bin; kg: number; sent: boolean } | null>(null)
  const id = params.get('bin')
  const bin = bins?.find((b) => b.id === id && b.active)

  if (saved) return (
    <div className="px-4 py-8" role="status">
      <span aria-hidden className="grid size-24 place-items-center bg-strap text-on-strap"><Check size={64} strokeWidth={3} /></span>
      <h1 className="head mt-6 text-[2.75rem] leading-tight!">{t.saved}</h1>
      <p className="mt-2 text-xl">{saved.bin.name}, {kg(saved.kg)} kg</p>
      {!saved.sent && <p className="mt-3 text-lg font-semibold">{t.savedOffline}</p>}
      <Button kind="strap" className="mt-8 min-h-16 w-full text-xl" onClick={() => { setSaved(null); setParams({}) }}>{t.another}</Button>
      <Link to="/pickups" className="btn mt-3 min-h-14 w-full text-lg">{t.toList}</Link>
    </div>
  )
  if (bin) return <Collect key={bin.id} bin={bin} back={() => setParams({})} done={(weight, sent) => setSaved({ bin, kg: weight, sent })} />
  return <Find bins={bins} wrong={id !== null && bins !== undefined} found={(b) => setParams({ bin: b })} />
}

function Find({ bins, wrong, found }: { bins: Bin[] | undefined; wrong: boolean; found: (id: string) => void }) {
  const { t } = useCopy()
  const video = useRef<HTMLVideoElement>(null)
  const [camera, setCamera] = useState<'starting' | 'on' | 'none'>('starting')
  const [error, setError] = useState<string | null>(null)
  const [text, setText] = useState('')

  const use = useCallback((id: string | null) => {
    if (!id) setError(t.notBin)
    else if (bins && !bins.some((b) => b.id === id && b.active)) setError(t.notFound)
    else found(id)
  }, [bins, found, t])
  const latest = useRef(use)
  useEffect(() => { latest.current = use })

  useEffect(() => {
    if (!video.current) return
    let live = true
    const scanner = new QrScanner(video.current, (r) => latest.current(binFrom(r.data)), { preferredCamera: 'environment', highlightScanRegion: false, maxScansPerSecond: 8 })
    scanner.start().then(() => { if (live) setCamera('on') }, () => { if (live) setCamera('none') })
    return () => { live = false; scanner.destroy() }
  }, [])

  return (
    <div className="pb-8">
      <h1 className="sr-only">{t.scan}</h1>
      <div className={`relative overflow-hidden bg-bottle ${camera === 'none' ? 'hidden' : 'h-[min(58dvh,30rem)]'}`}>
        <video ref={video} muted playsInline className="size-full object-cover" />
        <div aria-hidden className="absolute left-1/2 top-1/2 size-60 -translate-x-1/2 -translate-y-1/2 border-6 border-strap" />
        <p className="absolute inset-x-0 bottom-0 bg-bottle/85 px-4 py-3 text-center text-lg font-semibold text-on-bottle">{t.point}</p>
      </div>
      {camera === 'none' && <p className="px-4 pt-6 text-xl font-semibold">{t.noCamera}</p>}
      <form className="px-4 pt-6" noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); use(binFrom(text)) }}>
        <Field label={camera === 'none' ? t.find : t.typeNumber} error={error ?? (wrong ? t.notFound : null)}>
          {(c) => <input {...c} value={text} onChange={(e) => { setText(e.target.value); setError(null) }} inputMode="numeric" autoComplete="off" className="input num h-24 pb-0! pt-4! text-[4rem]!" />}
        </Field>
        <Button type="submit" kind={camera === 'none' ? 'strap' : 'plain'} className="mt-4 min-h-16 w-full text-xl">{t.find}</Button>
      </form>
    </div>
  )
}

function Collect({ bin, back, done }: { bin: Bin; back: () => void; done: (kg: number, sent: boolean) => void }) {
  const user = useUser()
  const { t, materials } = useCopy()
  const [material, setMaterial] = useState<Material>(bin.material)
  const [weight, setWeight] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [place, setPlace] = useState<Place | 'looking' | null>(navigator.geolocation ? 'looking' : null)
  const input = useRef<HTMLInputElement>(null)

  const locate = useCallback(() => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setPlace({ lat: coords.latitude, lng: coords.longitude, accuracy_m: Math.round(coords.accuracy) }),
      () => setPlace(null), { enableHighAccuracy: true, timeout: 12_000, maximumAge: 30_000 })
  }, [])
  useEffect(() => { if (navigator.geolocation) locate() }, [locate])

  async function save(event: FormEvent) {
    event.preventDefault()
    const kilos = Number(weight.replace(',', '.'))
    if (!(kilos > 0) || kilos > 5000) { setError(kilos > 5000 ? t.tooHeavy : t.needKg); input.current?.focus(); return }
    setSaving(true)
    const ref = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
    // Saved on the phone first, then sent: closing the browser halfway cannot lose it.
    enqueue({ worker: user.id, binName: bin.name, body: { client_ref: ref, bin_id: bin.id, material, estimated_kg: kilos, collected_at: new Date().toISOString(), ...(place && place !== 'looking' ? place : {}) } })
    const sent = navigator.onLine ? await flush(user.id) : 0
    done(kilos, sent > 0)
  }

  return (
    <form onSubmit={save} noValidate className="px-4 pb-8 pt-6">
      <div className="flex items-end gap-4">
        <p className="num text-[5.5rem]">{bin.id.replace('BIN-', '')}</p>
        <div className="pb-1"><h1 className="head text-xl leading-tight!">{bin.name}</h1><button type="button" onClick={back} className="link min-h-11">{t.other}</button></div>
      </div>
      <Field className="mt-6" label={t.howMuch} error={error}>
        {(c) => <span className="relative block"><input {...c} ref={input} value={weight} onChange={(e) => { setWeight(e.target.value.replace(/[^\d.,]/g, '')); setError(null) }} inputMode="decimal" autoComplete="off" className="input num h-32 pb-0! pe-16 pt-6! text-[6rem]!" /><span aria-hidden className="absolute bottom-6 end-4 text-xl font-semibold text-muted">kg</span></span>}
      </Field>
      <fieldset className="mt-7">
        <legend className="mb-2 font-semibold">{t.what}</legend>
        <div className="grid grid-cols-2 gap-2">
          {[bin.material, ...MATERIALS.filter((m) => m !== bin.material)].map((m) => (
            <label key={m} className="flex min-h-15 cursor-pointer items-center gap-3 border-2 border-line bg-plate px-3 text-lg font-semibold leading-tight has-checked:border-ink has-checked:shadow-[inset_0_0_0_2px_var(--ink)] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--focus)">
              <input type="radio" name="material" className="sr-only" checked={material === m} onChange={() => setMaterial(m)} />
              <span aria-hidden className="mass-fill size-6 shrink-0" style={{ background: materialColor(m) }} />{materials[m]}
              {material === m && <Check aria-hidden className="ms-auto size-5" />}
            </label>))}
        </div>
      </fieldset>
      <p role="status" className="mt-6 flex min-h-11 items-center gap-2 text-lg">
        {place === 'looking' ? <><LocateFixed aria-hidden className="size-5" />{t.locating}</> : place ? <><LocateFixed aria-hidden className="size-5 text-good" />{t.located}</>
          : <><LocateOff aria-hidden className="size-5" /><span className="flex-1">{t.noLocation}</span>{navigator.geolocation && <button type="button" className="link min-h-11" onClick={() => { setPlace('looking'); locate() }}>{t.tryLocation}</button>}</>}
      </p>
      <Button type="submit" kind="strap" pending={saving} className="mt-4 min-h-18 w-full text-xl">{t.save}</Button>
    </form>
  )
}
