import type { CSSProperties, ReactNode } from 'react'
import { kg, materialColor } from '../lib/format'

export type Part = { key: string; kg: number; kind: 'material' | 'lost' | 'guess'; material?: string; label?: string }

/**
 * The signature mark. Width is kilograms, always: `scale` is the weight that fills the full width,
 * so bars given the same scale can be compared by eye. Lost weight stays visible as red hatching.
 * Straps are drawn only on a sealed batch.
 */
export function MassBar({ parts, scale, height = 24, sealed = false, label, style }: {
  parts: Part[]; scale: number; height?: number; sealed?: boolean; label?: string; style?: CSSProperties
}) {
  const spoken = label ?? parts.map((p) => `${kg(p.kg)} kg ${p.kind === 'lost' ? 'lost' : p.label ?? ''}`.trim()).join(', ')
  const kept = parts.filter((p) => p.kind === 'material').reduce((sum, p) => sum + p.kg, 0)
  return (
    <div role="img" aria-label={spoken} className="relative flex w-full" style={{ height, ...style }}>
      {parts.filter((p) => p.kg > 0).map((p) => (
        <span
          key={p.key}
          className={`mass-fill h-full shrink-0 transition-[width] duration-300 ease-out ${p.kind === 'lost' ? 'hatch-loss' : p.kind === 'guess' ? 'hatch-guess' : ''}`}
          style={{
            // A 0.3 kg sliver still has to be findable beside a 900 kg load.
            width: `max(3px, ${(p.kg / scale) * 100}%)`,
            background: p.kind === 'material' ? materialColor(p.material ?? 'MIXED') : undefined,
            boxShadow: 'inset -2px 0 0 var(--steel)',
          }}
        />
      ))}
      {sealed && <Straps width={`max(3px, ${(kept / scale) * 100}%)`} height={height} />}
    </div>
  )
}

function Straps({ width, height }: { width: string; height: number }) {
  const over = Math.max(2, Math.round(height * 0.12))
  return (
    <span aria-hidden className="absolute left-0 overflow-hidden" style={{ width, top: -over, bottom: -over }}>
      {[22, 74].map((left) => (
        <span key={left} className="absolute inset-y-0 bg-strap" style={{ left: `${left}%`, width: Math.max(4, Math.round(height * 0.2)), boxShadow: '1px 0 0 rgb(0 0 0 / .25), -1px 0 0 rgb(0 0 0 / .12)' }} />
      ))}
    </span>
  )
}

export function Kg({ value, className = '', children }: { value: number; className?: string; children?: ReactNode }) {
  return <span className={`num ${className}`}>{kg(value)}<small>kg</small>{children}</span>
}

export const Swatch = ({ material }: { material: string }) => (
  <span aria-hidden className="mass-fill inline-block size-3 shrink-0" style={{ background: materialColor(material) }} />
)
