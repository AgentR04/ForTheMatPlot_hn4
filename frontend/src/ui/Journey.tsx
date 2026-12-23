import type { CSSProperties, ReactNode } from 'react'
import { kgFine as kg, materialColor, pct, ticks } from '../lib/format'

/**
 * The mass journey: one continuous silhouette read downwards. Its width is the batch's weight,
 * so every loss visibly narrows it. Text sits in a column on the left, at the step it describes.
 */
export function Journey({ children, label, scale }: { children: ReactNode; label: string; scale?: number }) {
  const marks = ticks(scale ?? 0)
  return (
    <>
      {scale !== undefined && <div aria-hidden className="journey-row text-sm text-muted">
        <span className="border-t-0!" />
        <div className="relative h-7">
          {marks.map((t, i) => (scale - t) / scale > 0.05 || i === 0 ? <span key={t} className="tab absolute bottom-0 border-s border-muted ps-1 leading-5" style={{ left: `${(t / scale) * 100}%` }}>{kg(t)}{i === 0 && ' kg'}</span> : null)}
        </div>
      </div>}
      <ol aria-label={label} className="journey" style={{ '--tick': scale ? `${((marks[1] ?? scale) / scale) * 100}%` : '200%' } as CSSProperties}>{children}</ol>
    </>
  )
}

const share = (value: number, scale: number) => `${Math.min((value / scale) * 100, 100)}%`

export function Step({ weight, scale, material, title, detail, guess, sealed, band, tall, children, unit = true }: {
  weight: number; scale: number; material: string; title: string; detail?: ReactNode; guess?: boolean; sealed?: boolean
  band?: { low: number; high: number; label: string }; tall?: boolean; children?: ReactNode; unit?: boolean
}) {
  return (
    <li className="journey-row" data-step={title}>
      <div className="py-3 pe-3 sm:pe-6">
        {unit && <p className={`num ${guess ? 'text-muted' : ''} text-[1.9rem] sm:text-[3.1rem]`}>{guess && <span className="sr-only">About </span>}{kg(weight)}<small>kg</small></p>}
        <p className="mt-1.5 font-semibold leading-tight">{title}</p>
        {detail && <div className="mt-0.5 text-sm text-muted">{detail}</div>}
      </div>
      <div className="relative" style={{ minHeight: tall ? '9rem' : '6.5rem' }}>
        <div className={`mass-fill absolute inset-y-0 left-0 transition-[width] duration-300 ease-out ${guess ? 'hatch-guess border-e-2 border-muted' : ''}`}
          style={{ width: `max(4px, ${share(weight, scale)})`, background: guess ? undefined : materialColor(material) }}>
          {sealed && <span aria-hidden className="absolute inset-0 overflow-hidden">
            {[16, 50, 84].map((left) => <span key={left} className="absolute -inset-y-1 w-[clamp(6px,2.2%,18px)] -translate-x-1/2 bg-strap" style={{ left: `${left}%`, boxShadow: '2px 0 0 rgb(0 0 0 / .22), -2px 0 0 rgb(0 0 0 / .12)' }} />)}
          </span>}
        </div>
        <span aria-hidden className="journey-ticks" />
        {band && <Band {...band} scale={scale} />}
        {children}
      </div>
    </li>
  )
}

/** Where the model expected the edge to land. */
export function Band({ low, high, label, scale }: { low: number; high: number; label: string; scale: number }) {
  return (
    <div className="absolute inset-y-0 z-10 border-x-2 border-dashed border-ink bg-ink/10" style={{ left: share(low, scale), width: `max(3px, calc(${share(high, scale)} - ${share(low, scale)}))` }}>
      <span className="absolute -bottom-0.5 right-full me-1.5 w-max max-w-28 bg-steel px-1.5 text-end text-sm leading-tight max-sm:hidden">{label}</span>
    </div>
  )
}

/** The narrowing between two weights. What fell away stays, hatched. */
export function Loss({ from, to, scale, material, why }: { from: number; to: number; scale: number; material: string; why: string }) {
  const lost = from - to
  const wide = Math.max(from, to), a = (from / scale) * 100, b = (to / scale) * 100
  return (
    <li className="journey-row journey-loss">
      <div className="py-2 pe-3 sm:pe-6">
        {Math.abs(lost) >= 0.05 ? <>
          <p className="num text-xl text-loss sm:text-[1.9rem]"><span aria-hidden>{lost > 0 ? '−' : '+'}</span>{kg(Math.abs(lost))}<small>kg</small></p>
          <p className="mt-1 text-sm">{pct(Math.abs(lost / from) * 100)} {lost > 0 ? why : 'gained, which processing cannot do'}</p>
        </> : <p className="text-sm text-muted">Nothing lost</p>}
      </div>
      <div className="relative min-h-16">
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
          <polygon points={`0,0 ${Math.min(a, b)},0 ${b},100 0,100`} fill={materialColor(material)} fillOpacity="0.55" style={{ transition: 'all 200ms' }} />
        </svg>
        {lost > 0 && <span className="hatch-loss mass-fill absolute inset-y-0" style={{ left: share(to, scale), width: `calc(${share(wide, scale)} - ${share(to, scale)})`, clipPath: 'polygon(0 0, 100% 0, 0 100%)', transition: 'left 300ms, width 300ms' }} />}
      </div>
    </li>
  )
}
