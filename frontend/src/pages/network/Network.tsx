import { Plus, Printer } from 'lucide-react'
import { lazy, Suspense, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { type S, useApi } from '../../api/client'
import { useLocked } from '../../app/session'
import { kg, materialColor, materialLabel, pct, plural } from '../../lib/format'
import { Button, Dialog, Failed, Loading } from '../../ui/kit'
import { MassBar, Swatch } from '../../ui/MassBar'
import { Accounts, AssignForm, PlaceForm } from './Forms'
import type { Spot } from './Map'
import './network.css'

const PlantMap = lazy(() => import('./Map'))
const TABS = [['vendors', 'Vendors'], ['bins', 'Bins'], ['buyers', 'Buyers'], ['accounts', 'Accounts']] as const
type Tab = typeof TABS[number][0]
const KIND = { vendors: 'vendor', bins: 'bin', buyers: 'buyer' } as const
type Editing = { kind: 'vendor' | 'bin' | 'buyer'; row: S['VendorScore'] | S['BinOut'] | S['PartnerOut'] | null }

export default function Network() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.find(([key]) => key === params.get('show'))?.[0] ?? 'vendors'
  const vendors = useApi('/api/vendors'), bins = useApi('/api/bins'), buyers = useApi('/api/partners'), config = useApi('/api/config')
  const locked = useLocked()
  const [picked, setPicked] = useState<string | null>(null)
  const [editing, setEditing] = useState<Editing | null>(null)
  const [assigning, setAssigning] = useState<S['BinOut'] | null>(null)

  const spots = useMemo(() => {
    if (!vendors.data || !bins.data || !buyers.data || !config.data) return []  // draw once, already in the right place
    const plant = config.data.plant as { name: string; lat: number; lng: number } | undefined
    const from = (rows: { id: string; name: string; lat: number; lng: number; active: boolean; material?: S['Material'] }[] | undefined, kind: Spot['kind']): Spot[] => rows?.filter((r) => r.active).map((r) => ({ id: r.id, name: r.name, lat: r.lat, lng: r.lng, kind, color: r.material && materialColor(r.material) })) ?? []
    return [...(plant ? [{ id: 'plant', kind: 'plant' as const, name: plant.name, lat: plant.lat, lng: plant.lng }] : []),
      ...(tab === 'vendors' ? from(vendors.data, 'vendor') : tab === 'bins' ? from(bins.data, 'bin') : tab === 'buyers' ? from(buyers.data, 'buyer') : [...from(vendors.data, 'vendor'), ...from(bins.data, 'bin')])]
  }, [tab, vendors.data, bins.data, buyers.data, config.data])

  const failed = [vendors, bins, buyers].find((q) => q.isError)
  const open = (t: Tab) => { setPicked(null); setParams({ show: t }, { replace: true }) }
  const row = (id: string) => ({ onMouseEnter: () => setPicked(id), className: `py-5 ps-4 border-s-6 ${picked === id ? 'border-s-strap bg-plate' : 'border-s-transparent'}` })
  const scale = Math.max(...(vendors.data ?? []).map((v) => v.intake_kg), 1)

  return (
    <div className="grid lg:h-[calc(100dvh-3.5rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="h-[42dvh] lg:order-2 lg:h-auto"><Suspense fallback={<div className="size-full bg-well" />}><PlantMap spots={spots} selected={picked} select={(id) => { setPicked(id); document.getElementById(`row-${id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }) }} /></Suspense></div>
      <div className="gutter min-w-0 py-6 [overflow-wrap:anywhere] lg:overflow-y-auto">
        <h1 className="sr-only">Network</h1>
        <nav aria-label="Network" className="-mx-2 flex flex-wrap">{TABS.map(([key, label]) => (
          <button key={key} type="button" aria-current={tab === key ? 'page' : undefined} onClick={() => open(key)} className={`head min-h-12 px-2 text-xl sm:text-2xl ${tab === key ? 'underline decoration-strap decoration-6 underline-offset-8' : 'text-muted hover:text-ink'}`}>{label}</button>))}</nav>
        {locked && <p className="mt-4 max-w-prose border-s-6 border-strap ps-4">Many people share this demo, so its people and places are fixed. In your own copy you can add and change them here.</p>}
        <div className="mt-7">
          {failed ? <Failed error={failed.error as Error} retry={() => failed.refetch()} /> : !vendors.data || !bins.data || !buyers.data ? <Loading /> : <>
            {tab === 'vendors' && <ul className="ruled">{vendors.data.map((v) => (
              <li key={v.id} id={`row-${v.id}`} {...row(v.id)}>
                <div className="flex items-baseline justify-between gap-4"><h2 className="head text-xl">{v.name}{!v.active && <span className="text-muted">, not in use</span>}</h2>{!locked && <Button kind="quiet" onClick={() => setEditing({ kind: 'vendor', row: v })}>Edit<span className="sr-only"> {v.name}</span></Button>}</div>
                <div className="mt-2 grid grid-cols-[5.5rem_1fr] items-center gap-3"><span className="num text-[1.7rem]">{kg(v.intake_kg)}<small>kg</small></span><MassBar height={18} scale={scale} label={`${kg(v.intake_kg)} kg brought in`} parts={[{ key: 'kept', kind: 'material', material: 'MIXED', kg: v.intake_kg }]} /></div>
                <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1">{([['Dirt in loads', v.contamination_pct === null ? 'not measured' : pct(v.contamination_pct)], ['Kept in processing', v.yield_pct === null ? 'none yet' : pct(v.yield_pct)], ['Average trust', v.trust_score === null ? 'none yet' : String(v.trust_score)], ['Flags', String(v.flags)]] as const).map(([k, value]) => <div key={k} className="flex gap-1.5"><dt className="text-muted">{k}</dt><dd className="font-semibold">{value}</dd></div>)}</dl>
                <p className="mt-1 text-sm text-muted">{v.area}, {plural(v.loads, 'load')}{v.phone && `, ${v.phone}`}</p>
              </li>))}</ul>}
            {tab === 'bins' && <>
              <Link to="/labels" className="btn mb-4"><Printer aria-hidden className="size-5" />Print labels for the bins</Link>
              <ul className="ruled">{bins.data.map((b) => (
                <li key={b.id} id={`row-${b.id}`} {...row(b.id)}>
                  <div className="grid grid-cols-[4.6rem_1fr] gap-4"><span className="num text-[2.6rem]">{b.id.replace('BIN-', '')}</span>
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2"><div><h2 className="head text-xl">{b.name}{!b.active && <span className="text-muted">, not in use</span>}</h2><p className="mt-1 text-muted">{b.address}</p>
                      <p className="mt-1 flex items-center gap-2"><Swatch material={b.material} />{materialLabel[b.material]}, {vendors.data?.find((v) => v.id === b.vendor_id)?.name}</p></div>
                      <div className="flex gap-2">{b.active && <Button onClick={() => setAssigning(b)}>Send someone<span className="sr-only"> to {b.name}</span></Button>}{!locked && <Button kind="quiet" onClick={() => setEditing({ kind: 'bin', row: b })}>Edit<span className="sr-only"> {b.name}</span></Button>}</div></div></div>
                </li>))}</ul></>}
            {tab === 'buyers' && <ul className="ruled">{buyers.data.map((b) => (
              <li key={b.id} id={`row-${b.id}`} {...row(b.id)}>
                <div className="flex items-baseline justify-between gap-4"><h2 className="head text-xl">{b.name}<span className="text-muted">, {b.city}{!b.active && ', not in use'}</span></h2>{!locked && <Button kind="quiet" onClick={() => setEditing({ kind: 'buyer', row: b })}>Edit<span className="sr-only"> {b.name}</span></Button>}</div>
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">{b.materials.map((m) => <span key={m} className="flex items-center gap-1.5"><Swatch material={m} />{materialLabel[m]}</span>)}</p>
                <p className="mt-1 text-muted">Grade {b.min_grade} or better, {kg(b.min_kg)} to {kg(b.max_kg)} kg an order, {Math.round(b.reliability * 100)}% settled as agreed</p>
              </li>))}</ul>}
            {tab === 'accounts' ? <Accounts buyers={buyers.data} locked={locked} /> : !locked && <Button className="mt-6" onClick={() => setEditing({ kind: KIND[tab], row: null })}><Plus aria-hidden className="size-5" />Add a {KIND[tab]}</Button>}
          </>}
        </div>
      </div>
      <Dialog open={editing !== null} onClose={() => setEditing(null)} title={editing?.row ? editing.row.name : `Add a ${editing?.kind}`}>
        {editing && <PlaceForm kind={editing.kind} row={editing.row} vendors={vendors.data ?? []} rows={(editing.kind === 'vendor' ? vendors.data : editing.kind === 'bin' ? bins.data : buyers.data) ?? []} done={(id) => { setEditing(null); setPicked(id) }} />}
      </Dialog>
      <Dialog open={assigning !== null} onClose={() => setAssigning(null)} title={`Empty ${assigning?.name}`}>{assigning && <AssignForm bin={assigning} done={() => setAssigning(null)} />}</Dialog>
    </div>
  )
}
