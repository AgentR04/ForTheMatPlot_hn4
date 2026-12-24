import { Printer } from 'lucide-react'
import { Link } from 'react-router'
import { useApi } from '../../api/client'
import { materialColor } from '../../lib/format'
import { Button, Failed, Loading, Logo } from '../../ui/kit'
import { Qr } from '../../ui/Qr'
import { MATERIAL_NAMES } from '../../worker/copy'

/** One label a bin. The code opens the scan screen on a worker's phone. */
export default function Labels() {
  const bins = useApi('/api/bins'), config = useApi('/api/config')
  if (bins.isError) return <div className="gutter py-8"><Failed error={bins.error} retry={() => bins.refetch()} /></div>
  if (!bins.data || !config.data) return <div className="gutter py-8"><Loading /></div>
  return (
    <div className="gutter py-8 print:p-0!">
      <div className="no-print mb-8 flex flex-wrap items-center justify-between gap-4">
        <div><h1 className="head text-2xl">Labels for the bins</h1><p className="mt-1 text-muted">Print these and fix each one to its bin.</p></div>
        <div className="flex gap-2"><Link to="/network?show=bins" className="btn">Back to bins</Link><Button kind="strap" onClick={() => print()}><Printer aria-hidden className="size-5" />Print</Button></div>
      </div>
      <ul className="grid gap-6 xl:grid-cols-2 print:block">{bins.data.filter((b) => b.active).map((b) => (
        <li key={b.id} style={{ color: '#000' }} className="grid grid-cols-[1fr_auto] break-inside-avoid border-4 border-current bg-white print:mb-6">
          <div className="flex min-w-0 flex-col p-5 [overflow-wrap:anywhere]"><p className="num text-[clamp(5rem,11vw,9.5rem)]">{b.id.replace('BIN-', '')}</p><p className="head mt-4 text-2xl">{b.name}</p><p>{b.address}</p><Logo className="mt-auto pt-6 text-xl" /></div>
          <div className="flex flex-col border-s-4 border-current p-4"><Qr text={`${config.data.public_url}/scan?bin=${b.id}`} label={`Code for ${b.id}`} className="w-[clamp(8rem,16vw,14rem)] print:w-64!" />
            <p className="mt-3 flex items-center gap-2 font-semibold"><span aria-hidden className="mass-fill size-6" style={{ background: materialColor(b.material) }} /><span>{MATERIAL_NAMES.en[b.material]}<span lang="hi" className="block text-sm">{MATERIAL_NAMES.hi[b.material]}</span><span lang="mr" className="block text-sm">{MATERIAL_NAMES.mr[b.material]}</span></span></p></div>
        </li>))}</ul>
    </div>
  )
}
