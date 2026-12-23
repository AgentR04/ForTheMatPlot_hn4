import { useApi, useSend } from '../../api/client'
import { useUser } from '../../app/session'
import { kg, MATERIALS, materialLabel, plural, rupees, shortId } from '../../lib/format'
import { Button, Empty, Failed, FormError, Loading, useToast } from '../../ui/kit'
import { MassBar } from '../../ui/MassBar'
import { Sealed } from './Sealed'

/** The same register for two readers: a brand sees everything sealed, a buyer what they bought. */
export default function Verified() {
  const buyer = useUser().role === 'partner'
  const passports = useApi('/api/passports')
  if (passports.isPending) return <div className="gutter py-8"><Loading /></div>
  if (passports.isError) return <div className="gutter py-8"><Failed error={passports.error} retry={() => passports.refetch()} /></div>
  const rows = passports.data
  const total = rows.reduce((s, r) => s + r.kg, 0)
  const parts = MATERIALS.map((m) => ({ key: m, kind: 'material' as const, material: m, label: materialLabel[m], kg: rows.filter((r) => r.material === m).reduce((s, r) => s + r.kg, 0) })).filter((p) => p.kg > 0)
  return (
    <div className="gutter py-8">
      <h1><span className="num num-hero block">{kg(total)}<small>kg</small></span><span className="head mt-5 block text-2xl">{buyer ? 'bought by you, each batch with its passport' : 'recovered, sold and sealed, and open to your own check'}</span></h1>
      {total > 0 && <div className="mt-8">
        <MassBar sealed height={72} scale={total} parts={parts} />
        <ul className="mt-3 flex flex-wrap gap-x-8 gap-y-1">{parts.map((p) => <li key={p.key} className="flex items-center gap-2"><span aria-hidden className="mass-fill size-3" style={{ background: `var(--m-${p.key.toLowerCase()})` }} /><span className="font-semibold">{p.label}</span> {kg(p.kg)} kg</li>)}</ul>
      </div>}
      {buyer && <Requests />}
      <h2 className="head mb-4 mt-12 text-2xl">{buyer ? 'Your batches' : 'Check any batch yourself'}</h2>
      {rows.length ? <Sealed rows={rows} showBuyer={!buyer} /> : <Empty title="Nothing sealed yet">{buyer ? 'When the plant sells you a batch, its passport appears here.' : 'Batches appear here once the plant sells them.'}</Empty>}
    </div>
  )
}

function Requests() {
  const requests = useApi('/api/requests')
  const withdraw = useSend('post', '/api/requests/{request_id}/withdraw')
  const toast = useToast()
  const open = requests.data?.filter((r) => r.status === 'OPEN') ?? []
  if (!open.length) return null
  return (
    <section className="mt-12">
      <h2 className="head text-2xl">Waiting for the plant to answer</h2>
      <FormError error={withdraw.error} />
      <ul className="ruled mt-4">{open.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
          <span><span className="block text-lg font-semibold">{kg(r.kg)} kg of {materialLabel[r.material]}, <span className="code">{shortId(r.batch_id)}</span></span><span className="text-muted">{r.offer_per_kg ? `You offered ${rupees(r.offer_per_kg)} a kg.` : 'No price offered.'} {r.note}</span></span>
          <Button pending={withdraw.isPending} onClick={() => withdraw.mutate({ path: { request_id: r.id } }, { onSuccess: () => toast('Request withdrawn') })}>Withdraw</Button>
        </li>))}</ul>
      <p className="sr-only" role="status">{plural(open.length, 'open request')}</p>
    </section>
  )
}
