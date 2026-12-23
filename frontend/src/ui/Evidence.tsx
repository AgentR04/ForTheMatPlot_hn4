import type { S } from '../api/client'
import { kgFine as kg, pct } from '../lib/format'
import { MassBar } from './MassBar'

type Numbers = Record<string, number>

/** The reading that raised a flag, drawn against what was expected. The sentence is secondary. */
export function Evidence({ flag }: { flag: S['AnomalyOut'] }) {
  const e = flag.evidence as Numbers
  const n = (key: string) => (typeof e[key] === 'number' ? e[key] : 0)
  switch (flag.rule) {
    case 'EXCESSIVE_LOSS':
      return <Range value={n('loss_pct')} from={0} to={n('limit_pct')} usual={n('usual_pct')} format={pct} what="lost" normal="Normal loss" />
    case 'VENDOR_QUALITY':
      return <Range value={n('contamination_pct')} from={0} to={Math.max(n('usual_pct') * 2, 6)} usual={n('usual_pct')} format={pct} what="contaminated" normal="Expected from this vendor" />
    case 'FAR_FROM_BIN':
      return <Range value={n('distance_m')} from={0} to={n('limit_m')} format={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)} km` : `${Math.round(v)} m`)} what="from the bin" normal="Close enough to the bin" />
    case 'TOO_FAST':
      return <Range value={n('duration_min')} from={n('minimum_min')} to={Math.max(n('minimum_min') * 2, n('duration_min') * 1.4)} open format={(v) => `${Math.round(v)} min`} what="recorded" normal="Possible for this much" />
    case 'WEIGHT_GAIN':
      return <Pair scale={Math.max(n('output_kg'), n('input_kg'))} rows={[['Went in', n('input_kg'), 0], ['Came out', n('input_kg'), n('output_kg') - n('input_kg')]]} material={flag.material} note={`${kg(n('output_kg') - n('input_kg'))} kg appeared`} />
    case 'UNACCOUNTED':
      return <Pair scale={n('input_kg')} rows={[['Went in', n('input_kg'), 0], ['Weighed out', n('output_kg'), n('missing_kg')]]} material={flag.material} note={`${kg(n('missing_kg'))} kg has no record`} />
    case 'TRANSIT_LOSS':
      return <Pair scale={n('estimated_kg')} rows={[['Estimated', n('estimated_kg'), 0], ['Weighed', n('weighed_kg'), n('estimated_kg') - n('weighed_kg')]]} material={flag.material} note={`${kg(n('estimated_kg') - n('weighed_kg'))} kg lighter`} />
    case 'UNUSUAL_PATTERN':
      return (
        <div className="flex gap-8">
          <p><span className="num num-lg">{pct(n('loss_pct'))}</span><br />lost</p>
          <p><span className="num num-lg">{n('kg_per_min')}</span><br />kg a minute</p>
        </div>
      )
    default:
      return null
  }
}

function Range({ value, from, to, usual, open, format, what, normal }: {
  value: number; from: number; to: number; usual?: number; open?: boolean; format: (v: number) => string; what: string; normal: string
}) {
  const max = Math.max(value, to) * 1.12 || 1
  const at = (v: number) => `${Math.min((v / max) * 100, 100)}%`
  const outside = value < from || value > to
  const flip = value / max > 0.6
  const [start, end] = value > to ? [to, value] : [value, from]
  return (
    <div role="img" aria-label={`${format(value)} ${what}. ${normal}: ${open ? `at least ${format(from)}` : `up to ${format(to)}`}${usual ? `, usually ${format(usual)}` : ''}.`}>
      <div className="relative h-13">
        <p className="absolute bottom-1 whitespace-nowrap" style={flip ? { right: `calc(100% - ${at(value)})` } : { left: at(value) }}>
          <span className="num num-lg text-loss">{format(value)}</span> <span className="font-semibold">{what}</span>
        </p>
      </div>
      <div className="relative h-7 bg-well">
        <span className="absolute inset-y-0 bg-good/35" style={{ left: at(from), width: open ? `calc(100% - ${at(from)})` : `calc(${at(to)} - ${at(from)})` }} />
        {outside && <span className="hatch-loss absolute inset-y-0" style={{ left: at(start), width: `calc(${at(end)} - ${at(start)})` }} />}
        {usual !== undefined && usual > 0 && <span className="absolute inset-y-0 w-0.5 bg-ink" style={{ left: at(usual) }} />}
        <span className="absolute -top-2 bottom-[-4px] w-1 -translate-x-1/2 bg-loss" style={{ left: at(value) }} />
      </div>
      <div className="relative mt-1.5 text-sm">
        <span style={{ paddingInlineStart: open ? at(from) : 0 }} className="block">{normal}: {open ? `${format(from)} or more` : `up to ${format(to)}`}{usual ? `, usually ${format(usual)}` : ''}</span>
      </div>
    </div>
  )
}

function Pair({ rows, scale, material, note }: { rows: [string, number, number][]; scale: number; material: string; note: string }) {
  return (
    <div>
      <p className="mb-2"><span className="num num-lg text-loss">{note.split(' ')[0]}<small>kg</small></span> <span className="font-semibold">{note.split(' ').slice(2).join(' ')}</span></p>
      <div className="grid grid-cols-[6.5rem_1fr] items-center gap-x-3 gap-y-1.5 text-sm">
        {rows.map(([name, base, extra]) => (
          <div key={name} className="contents">
            <span>{name}</span>
            <MassBar scale={scale} height={24} label={`${name}: ${kg(base)} kg`} parts={[{ key: 'base', kg: base, kind: 'material', material }, { key: 'x', kg: extra, kind: 'lost' }]} />
          </div>
        ))}
      </div>
    </div>
  )
}
