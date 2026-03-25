import { getMaterialAccent } from '../../theme/materialTheme.js'

/** Compact material label — same look as Carbon / EPR / batch lists */
export default function MaterialChip({ material, className = '' }) {
  const a = getMaterialAccent(material)
  return (
    <span
      className={`text-xs px-2 py-0.5 rounded inline-block ${className}`}
      style={{
        fontFamily: 'var(--font-mono)',
        background: a.soft,
        color: a.bar,
        boxShadow: `inset 0 0 0 1px ${a.border}44`,
      }}
    >
      {material}
    </span>
  )
}
