/**
 * Canonical material palette for CIRCULENS UI (Carbon breakdown, EPR, batches, passports).
 * Use getMaterialAccent() or MaterialChip — keeps charts, tables, and badges aligned.
 */
export const MATERIAL_TYPES_ORDER = ['PET', 'HDPE', 'MIXED', 'EWASTE', 'CARDBOARD']

export const MATERIAL_ACCENTS = {
  PET: { bar: '#22C55E', soft: 'rgba(34, 197, 94, 0.14)', border: '#22C55E' },
  HDPE: { bar: '#3B82F6', soft: 'rgba(59, 130, 246, 0.14)', border: '#3B82F6' },
  MIXED: { bar: '#14B8A6', soft: 'rgba(20, 184, 166, 0.14)', border: '#14B8A6' },
  EWASTE: { bar: '#A855F7', soft: 'rgba(168, 85, 247, 0.14)', border: '#A855F7' },
  CARDBOARD: { bar: '#D97706', soft: 'rgba(217, 119, 6, 0.14)', border: '#D97706' },
}

const FALLBACK = {
  bar: 'var(--teal-light)',
  soft: 'var(--teal-dim)',
  border: 'var(--teal)',
}

export function getMaterialAccent(material) {
  return MATERIAL_ACCENTS[material] ?? FALLBACK
}

/** Primary stroke/fill hex (or CSS) per material — for Recharts, Plotly, legacy call sites */
export const materialColors = Object.fromEntries(
  MATERIAL_TYPES_ORDER.map((k) => [k, MATERIAL_ACCENTS[k].bar])
)

export function materialColorHex(material) {
  return MATERIAL_ACCENTS[material]?.bar ?? '#0D9488'
}
