import { type FormEvent, type ReactNode, useState } from 'react'
import { type ApiError, type S, useApi, useSend } from '../../api/client'
import { MATERIALS, materialLabel, today } from '../../lib/format'
import { useUser } from '../../app/session'
import { Button, Dialog, Field, fieldError, FormError, useToast } from '../../ui/kit'

type Kind = 'vendor' | 'bin' | 'buyer'
type Row = S['VendorScore'] | S['BinOut'] | S['PartnerOut']
const NOUN: Record<Kind, string> = { vendor: 'Vendor', bin: 'Bin', buyer: 'Buyer' }
const nextId = (rows: { id: string }[], prefix: string, width: number) => `${prefix}-${String(Math.max(0, ...rows.map((r) => Number(r.id.replace(/\D/g, '')) || 0)) + 1).padStart(width, '0')}`

export function PlaceForm({ kind, row, rows, vendors, done }: { kind: Kind; row: Row | null; rows: Row[]; vendors: S['VendorScore'][]; done: (id: string) => void }) {
  const toast = useToast()
  const create = { vendor: useSend('post', '/api/vendors'), bin: useSend('post', '/api/bins'), buyer: useSend('post', '/api/partners') }
  const change = { vendor: useSend('put', '/api/vendors/{vendor_id}'), bin: useSend('put', '/api/bins/{bin_id}'), buyer: useSend('put', '/api/partners/{partner_id}') }
  const [locating, setLocating] = useState(false)
  const [spot, setSpot] = useState({ lat: String(row?.lat ?? ''), lng: String(row?.lng ?? '') })
  const active = row ? change[kind] : create[kind]
  const error = active.error as ApiError | null
  const bin = kind === 'bin' ? row as S['BinOut'] | null : null
  const buyer = kind === 'buyer' ? row as S['PartnerOut'] | null : null
  const vendor = kind === 'vendor' ? row as S['VendorScore'] | null : null
  const id = row?.id ?? (kind === 'vendor' ? nextId(rows, 'V', 2) : kind === 'bin' ? nextId(rows, 'BIN', 3) : nextId(rows, 'P', 2))

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const f = new FormData(event.currentTarget)
    const text = (k: string) => String(f.get(k) ?? '').trim()
    const num = (k: string) => text(k) === '' ? NaN : Number(text(k))
    const base = { id: text('id').toUpperCase(), name: text('name'), lat: num('lat'), lng: num('lng'), active: row ? f.get('active') === 'on' : true }
    const after = { onSuccess: () => { toast(`${NOUN[kind]} saved`); done(base.id) } }
    if (kind === 'vendor') {
      const body = { ...base, area: text('area'), phone: text('phone') || null }
      if (row) change.vendor.mutate({ path: { vendor_id: row.id }, body }, after); else create.vendor.mutate({ body }, after)
    } else if (kind === 'bin') {
      const body = { ...base, address: text('address'), material: text('material') as S['Material'], vendor_id: text('vendor_id') }
      if (row) change.bin.mutate({ path: { bin_id: row.id }, body }, after); else create.bin.mutate({ body }, after)
    } else {
      const body = { ...base, city: text('city'), materials: f.getAll('materials') as S['Material'][], min_grade: text('min_grade') as 'A' | 'B' | 'C', min_kg: num('min_kg'), max_kg: num('max_kg'), reliability: num('reliability') / 100 }
      if (row) change.buyer.mutate({ path: { partner_id: row.id }, body }, after); else create.buyer.mutate({ body }, after)
    }
  }
  const FIELDS = ['id', 'name', 'area', 'city', 'phone', 'address', 'lat', 'lng', 'vendor_id', 'materials', 'min_kg', 'max_kg', 'reliability']
  const input = (name: string, label: string, value: string | number | undefined | null, more: { optional?: boolean; hint?: string; type?: string; className?: string } = {}): ReactNode => (
    <Field label={label} optional={more.optional} hint={more.hint} error={fieldError(error, name)} className={more.className}>
      {(c) => <input {...c} name={name} type={more.type ?? 'text'} step="any" defaultValue={value ?? ''} className="input" autoComplete="off" />}
    </Field>)

  return (
    <form noValidate onSubmit={submit} className="grid grid-cols-2 gap-4">
      <Field label="Number" error={fieldError(error, 'id')}>{(c) => <input {...c} name="id" defaultValue={id} readOnly={!!row} className="input uppercase read-only:bg-well" />}</Field>
      {input('name', 'Name', row?.name)}
      {kind === 'vendor' && <>{input('area', 'Area', vendor?.area)}{input('phone', 'Phone', vendor?.phone, { optional: true, type: 'tel' })}</>}
      {kind === 'bin' && <>
        {input('address', 'Where it stands', bin?.address, { className: 'col-span-2', hint: 'What a worker looks for, like “Exit 1, by the ticket office”.' })}
        <Field label="Usually holds">{(c) => <select {...c} name="material" defaultValue={bin?.material ?? 'MIXED'} className="input">{MATERIALS.map((m) => <option key={m} value={m}>{materialLabel[m]}</option>)}</select>}</Field>
        <Field label="Belongs to" error={fieldError(error, 'vendor_id')}>{(c) => <select {...c} name="vendor_id" defaultValue={bin?.vendor_id} className="input">{vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select>}</Field>
      </>}
      {kind === 'buyer' && <>
        {input('city', 'City', buyer?.city)}
        <Field label="Lowest grade taken">{(c) => <select {...c} name="min_grade" defaultValue={buyer?.min_grade ?? 'B'} className="input">{['A', 'B', 'C'].map((g) => <option key={g}>{g}</option>)}</select>}</Field>
        <fieldset className="col-span-2"><legend className="mb-1 font-semibold">Takes</legend>
          <div className="flex flex-wrap gap-x-5">{MATERIALS.filter((m) => m !== 'MIXED').map((m) => <label key={m} className="flex min-h-11 items-center gap-2"><input type="checkbox" name="materials" value={m} defaultChecked={buyer?.materials.includes(m)} className="size-5 accent-(--ink)" />{materialLabel[m]}</label>)}</div>
          {fieldError(error, 'materials') && <p className="text-sm font-semibold text-loss">Choose at least one material.</p>}</fieldset>
        {input('min_kg', 'Smallest order, kg', buyer?.min_kg ?? 50, { type: 'number' })}{input('max_kg', 'Largest order, kg', buyer?.max_kg ?? 1000, { type: 'number' })}
        {input('reliability', 'Orders settled as agreed, %', Math.round((buyer?.reliability ?? 0.7) * 100), { type: 'number', className: 'col-span-2' })}
      </>}
      {(['lat', 'lng'] as const).map((k) => (
        <Field key={k} label={k === 'lat' ? 'Latitude' : 'Longitude'} error={fieldError(error, k)}>{(c) => <input {...c} name={k} type="number" step="any" value={spot[k]} onChange={(e) => setSpot({ ...spot, [k]: e.target.value })} className="input" />}</Field>))}
      <Button className="col-span-2 justify-self-start" pending={locating} onClick={() => {
        setLocating(true)
        navigator.geolocation.getCurrentPosition(({ coords }) => { setSpot({ lat: coords.latitude.toFixed(5), lng: coords.longitude.toFixed(5) }); setLocating(false) }, () => { setLocating(false); toast('Your position is not available. Type it instead.') }, { timeout: 10_000 })
      }}>Use where I am now</Button>
      {row && <label className="col-span-2 flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" name="active" defaultChecked={row.active} className="size-5 accent-(--ink)" />In use</label>}
      <div className="col-span-2 grid justify-items-start gap-3"><FormError error={error} fields={FIELDS} /><Button type="submit" kind="strap" pending={active.isPending}>Save {NOUN[kind].toLowerCase()}</Button></div>
    </form>
  )
}

export function AssignForm({ bin, done }: { bin: S['BinOut']; done: () => void }) {
  const users = useApi('/api/users')
  const assign = useSend('post', '/api/pickups')
  const toast = useToast()
  const workers = users.data?.filter((u) => u.role === 'worker' && u.active) ?? []
  return (
    <form noValidate className="grid gap-4" onSubmit={(e) => {
      e.preventDefault()
      const f = new FormData(e.currentTarget)
      assign.mutate({ body: { bin_id: bin.id, worker_id: Number(f.get('worker_id')), due_on: String(f.get('due_on')) } }, { onSuccess: (p) => { toast(`${p.worker_name} will empty ${bin.name}`); done() } })
    }}>
      <Field label="Worker" error={fieldError(assign.error, 'worker_id')}>{(c) => <select {...c} name="worker_id" className="input">{workers.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>}</Field>
      <Field label="Day" error={fieldError(assign.error, 'due_on')}>{(c) => <input {...c} name="due_on" type="date" min={today()} defaultValue={today()} className="input" />}</Field>
      <FormError error={assign.error} fields={['worker_id', 'due_on']} />
      <Button type="submit" kind="strap" pending={assign.isPending} disabled={!workers.length} className="justify-self-start">Assign pickup</Button>
      {users.isSuccess && !workers.length && <p className="text-muted">Add a field worker under Accounts first.</p>}
    </form>
  )
}

const ROLES: Record<S['Role'], string> = { manager: 'Plant manager', worker: 'Field worker', brand: 'Brand owner', partner: 'Buyer' }
export function Accounts({ buyers, locked }: { buyers: S['PartnerOut'][]; locked: boolean }) {
  const users = useApi('/api/users')
  const patch = useSend('patch', '/api/users/{user_id}')
  const create = useSend('post', '/api/users')
  const toast = useToast()
  const me = useUser()
  const shared = new Set(useApi('/api/config').data?.demo_accounts.map((a) => a.email))
  const [resetting, setResetting] = useState<S['UserOut'] | null>(null)
  const [adding, setAdding] = useState(false)
  const [role, setRole] = useState<S['Role']>('worker')
  const FIELDS = ['email', 'name', 'password', 'phone', 'partner_id']
  return (
    <>
      {!resetting && <FormError error={patch.error} />}
      <ul className="ruled">{users.data?.map((u) => (
        <li key={u.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
          <span className={u.active ? '' : 'text-muted'}><span className="block font-semibold">{u.name}{!u.active && ', cannot sign in'}</span><span className="text-muted">{ROLES[u.role]}, {u.email}{u.phone && `, ${u.phone}`}</span></span>
          {shared.has(u.email) ? <span className="text-sm text-muted">Shared demo account, fixed</span> : !locked && <span className="flex flex-wrap gap-2">
            <Button kind="quiet" onClick={() => { patch.reset(); setResetting(u) }}>New password<span className="sr-only"> for {u.name}</span></Button>
          {u.id !== me.id && <Button kind="quiet" disabled={patch.isPending} onClick={() => patch.mutate({ path: { user_id: u.id }, body: { active: !u.active } }, { onSuccess: () => toast(u.active ? `${u.name} can no longer sign in` : `${u.name} can sign in again`) })}>{u.active ? 'Stop access' : 'Allow access'}<span className="sr-only"> for {u.name}</span></Button>}</span>}
        </li>))}</ul>
      {locked ? null : !adding ? <Button className="mt-5" onClick={() => setAdding(true)}>Add an account</Button> : (
        <form noValidate className="mt-6 grid gap-4 bg-plate p-5 sm:grid-cols-2" onSubmit={(e) => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          const text = (k: string) => String(f.get(k) ?? '').trim()
          create.mutate({ body: { name: text('name'), email: text('email'), role, password: String(f.get('password') ?? ''), phone: text('phone') || null, partner_id: role === 'partner' ? text('partner_id') : null } }, { onSuccess: (u) => { toast(`${u.name} can sign in now`); setAdding(false) } })
        }}>
          <Field label="Name" error={fieldError(create.error, 'name')}>{(c) => <input {...c} name="name" autoComplete="off" className="input" />}</Field>
          <Field label="Role">{(c) => <select {...c} value={role} onChange={(e) => setRole(e.target.value as S['Role'])} className="input">{Object.entries(ROLES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>}</Field>
          <Field label="Email" error={fieldError(create.error, 'email')}>{(c) => <input {...c} name="email" type="email" autoComplete="off" className="input" />}</Field>
          <Field label="First password" hint="At least 10 characters." error={fieldError(create.error, 'password')}>{(c) => <input {...c} name="password" type="password" autoComplete="new-password" className="input" />}</Field>
          {role === 'partner' ? <Field label="Buys for" error={fieldError(create.error, 'partner_id')}>{(c) => <select {...c} name="partner_id" className="input">{buyers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>}</Field>
            : <Field label="Phone" optional hint="With country code. Links WhatsApp messages to this person." error={fieldError(create.error, 'phone')}>{(c) => <input {...c} name="phone" type="tel" autoComplete="off" className="input" />}</Field>}
          <div className="grid content-end gap-3 sm:col-span-2"><FormError error={create.error} fields={FIELDS} /><div className="flex gap-2"><Button type="submit" kind="strap" pending={create.isPending}>Add account</Button><Button kind="quiet" onClick={() => setAdding(false)}>Cancel</Button></div></div>
        </form>)}
      <Dialog open={resetting !== null} onClose={() => setResetting(null)} title={`New password for ${resetting?.name}`}>
        <form noValidate className="grid gap-4" onSubmit={(e) => {
          e.preventDefault()
          if (!resetting) return
          patch.mutate({ path: { user_id: resetting.id }, body: { password: String(new FormData(e.currentTarget).get('password') ?? '') } }, { onSuccess: (u) => { toast(`${u.name} has a new password`); setResetting(null) } })
        }}>
          <Field label="New password" hint="At least 10 characters. Every phone and computer they use is signed out." error={fieldError(patch.error, 'password')}>{(c) => <input {...c} name="password" type="password" autoComplete="new-password" className="input" />}</Field>
          <FormError error={patch.error} fields={['password']} />
          <Button type="submit" kind="strap" pending={patch.isPending} className="justify-self-start">Save password</Button>
        </form>
      </Dialog>
    </>
  )
}
