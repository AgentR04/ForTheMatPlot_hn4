import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, ExternalLink } from 'lucide-react'
import PageWrapper from '../components/layout/PageWrapper.jsx'
import Card from '../components/ui/Card.jsx'
import MaterialChip from '../components/ui/MaterialChip.jsx'
import { batches } from '../data/batches.js'
import { fmtKg, fmtDate } from '../utils/formatters.js'
import { MATERIAL_TYPES_ORDER } from '../theme/materialTheme.js'

const SCOPE_OPTIONS = [
  { key: 'ALL', label: 'All batches' },
  { key: 'DISPATCHED', label: 'Dispatched' },
  { key: 'ACTIVE', label: 'In facility' },
]

export default function Passports() {
  const [search, setSearch] = useState('')
  const [material, setMaterial] = useState('ALL')
  const [scope, setScope] = useState('ALL')

  const rows = useMemo(() => {
    let list = [...batches]
    if (scope === 'DISPATCHED') list = list.filter((b) => b.status === 'DISPATCHED')
    if (scope === 'ACTIVE') list = list.filter((b) => b.status !== 'DISPATCHED')
    if (material !== 'ALL') list = list.filter((b) => b.material_type === material)
    const q = search.trim().toLowerCase()
    if (q) list = list.filter((b) => b.batch_id.toLowerCase().includes(q))

    list.sort((a, b) => {
      if (a.status === 'DISPATCHED' && b.status !== 'DISPATCHED') return -1
      if (a.status !== 'DISPATCHED' && b.status === 'DISPATCHED') return 1
      const ad = a.dispatch_date ? new Date(a.dispatch_date).getTime() : 0
      const bd = b.dispatch_date ? new Date(b.dispatch_date).getTime() : 0
      if (a.status === 'DISPATCHED' && b.status === 'DISPATCHED') return bd - ad
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
    })
    return list
  }, [search, material, scope])

  return (
    <PageWrapper
      title="Material passports"
      subtitle="Each batch has a public passport page. Choose one for the full chain-of-custody view."
    >
      <Card className="mb-5 border border-[var(--border)] p-4 shadow-none">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search batch ID…"
              className="w-full rounded-lg py-2 pl-8 pr-3 text-sm outline-none"
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                color: 'var(--text-primary)',
                fontFamily: 'var(--font-mono)',
              }}
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {SCOPE_OPTIONS.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setScope(s.key)}
                className="rounded-lg px-3 py-1.5 font-mono text-xs transition-all"
                style={{
                  background: scope === s.key ? 'var(--teal-dim)' : 'var(--surface)',
                  color: scope === s.key ? 'var(--teal-light)' : 'var(--text-muted)',
                  border: '1px solid var(--border)',
                  cursor: 'pointer',
                }}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1">
            {['ALL', ...MATERIAL_TYPES_ORDER].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMaterial(m)}
                className="rounded-lg px-2.5 py-1 font-mono text-[11px] transition-all"
                style={{
                  background: material === m ? 'var(--surface)' : 'transparent',
                  color: material === m ? 'var(--text-primary)' : 'var(--text-muted)',
                  border: `1px solid ${material === m ? 'var(--border)' : 'var(--border-dim)'}`,
                  cursor: 'pointer',
                }}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-3 font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
          {rows.length} batch{rows.length !== 1 ? 'es' : ''} · passports open in full page (public URL)
        </p>
      </Card>

      <Card className="overflow-hidden border border-[var(--border)] p-0 shadow-none">
        <div className="border-b px-5 py-3" style={{ borderColor: 'var(--border-dim)', background: 'var(--surface)' }}>
          <h3 className="m-0 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            Batches
          </h3>
          <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            Dispatched batches are listed first (newest dispatch). In-facility batches still have live passports.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border-dim)' }}>
                {['Batch ID', 'Material', 'Status', 'Verified kg', 'Dispatch', 'Trust', 'Passport'].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-3 text-left font-mono text-[10px] font-semibold uppercase tracking-wide"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.batch_id} className="border-b" style={{ borderColor: 'var(--border-dim)' }}>
                  <td className="px-4 py-3 font-mono text-xs" style={{ color: 'var(--text-primary)' }}>
                    {b.batch_id}
                  </td>
                  <td className="px-4 py-3">
                    <MaterialChip material={b.material_type} />
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    {b.status}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                    {fmtKg(b.current_weight)}
                  </td>
                  <td className="px-4 py-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {b.dispatch_date ? fmtDate(b.dispatch_date) : '—'}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                    {b.trust_score}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      to={`/passport/${b.batch_id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium no-underline transition-opacity hover:opacity-85"
                      style={{
                        background: 'var(--surface)',
                        color: 'var(--text-primary)',
                        border: '1px solid var(--border)',
                        fontFamily: 'var(--font-sans)',
                      }}
                    >
                      Open
                      <ExternalLink size={12} />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && (
            <p className="px-5 py-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
              No batches match these filters.
            </p>
          )}
        </div>
      </Card>
    </PageWrapper>
  )
}
