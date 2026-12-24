import type { S } from '../api/client'

export type Material = S['Material']

/** Fixed order: neighbours are checked for colour-blind separation, and mixed scrap sits above what it is sorted into. */
export const MATERIALS: Material[] = ['MIXED', 'PET', 'CARDBOARD', 'HDPE', 'ALUMINIUM', 'EWASTE', 'OIL']
export const materialLabel: Record<Material, string> = {
  PET: 'PET', HDPE: 'HDPE', ALUMINIUM: 'Aluminium', CARDBOARD: 'Cardboard', EWASTE: 'E-waste', OIL: 'Used oil', MIXED: 'Mixed',
}
export const materialColor = (m: string) => `var(--m-${m.toLowerCase()})`

/** Weight without its unit. Slivers keep a decimal; loads do not need one. */
export function kg(value: number): string {
  const digits = Math.abs(value) < 100 && !Number.isInteger(value) ? 1 : 0
  return value.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: digits })
}
/** One decimal at any size, where a reader may subtract one weight from the next. */
export const kgFine = (value: number) => value.toLocaleString('en-IN', { maximumFractionDigits: 1 })
/** Round steps for a kilogram axis: about `count` of them, ending at or below `max`. */
export function ticks(max: number, count = 5): number[] {
  if (!(max > 0)) return [0]
  const rough = max / count, power = 10 ** Math.floor(Math.log10(rough))
  const step = ([1, 2, 5, 10].find((m) => m * power >= rough) ?? 10) * power
  return Array.from({ length: Math.floor(max / step + 1e-9) + 1 }, (_, i) => +(i * step).toFixed(6))
}
/** The exact recorded weight, for tables and documents. */
export const kgExact = (value: number) => `${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })} kg`
export const pct = (value: number) => `${value.toLocaleString('en-IN', { maximumFractionDigits: 1 })}%`
export const rupees = (value: number) => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
export function co2e(value: number): { value: string; unit: string } {
  return value >= 1000
    ? { value: (value / 1000).toLocaleString('en-IN', { maximumFractionDigits: 1 }), unit: 'tonnes' }
    : { value: kg(value), unit: 'kg' }
}

// Days and times are the plant's, as on the server, wherever the reader is.
const timeZone = 'Asia/Kolkata'
const at = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00+05:30` : iso)
export const day = (iso: string) => at(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone })
export const dayShort = (iso: string) => at(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone })
export const time = (iso: string) => at(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone })
export const dateTime = (iso: string) => `${dayShort(iso)}, ${time(iso)}`
export const month = (ym: string, long = false) => new Date(`${ym}-15T12:00:00`).toLocaleDateString('en-IN', { month: long ? 'long' : 'short', year: 'numeric' })

export function ago(iso: string, now = Date.now()): string {
  const minutes = Math.round((now - new Date(iso).getTime()) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)} h ago`
  const days = Math.round(minutes / 1440)
  return days < 30 ? `${days} day${days === 1 ? '' : 's'} ago` : day(iso)
}
export const today = (now = new Date()) => now.toLocaleDateString('en-CA', { timeZone })
/** The month `back` months before this one, as "2026-12". */
export function monthsAgo(back: number, now = new Date()): string {
  const [year = 0, month = 1] = today(now).split('-').map(Number)
  return new Date(Date.UTC(year, month - 1 - back, 1)).toISOString().slice(0, 7)
}
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`

/** "B-20261222-XD57" is read aloud by its last four characters; the rest is the date. */
export const shortId = (id: string) => id.split('-').at(-1) ?? id

export function change(now: number, before: number | null): string | null {
  if (before === null || before === 0) return null
  const delta = ((now - before) / before) * 100
  if (Math.abs(delta) < 1) return 'about the same as'
  return `${Math.abs(Math.round(delta))}% ${delta > 0 ? 'more' : 'less'} than`
}

export const statusLabel: Record<S['BatchStatus'], string> = {
  RECEIVED: 'Weighed in', SEGREGATED: 'Sorted', PROCESSED: 'Processed', READY: 'Ready to sell',
  DISPATCHED: 'Sold and sealed', SPLIT: 'Split by sorting', REJECTED: 'Rejected',
}
