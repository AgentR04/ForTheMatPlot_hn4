import clsx from 'clsx'

/**
 * Status/label badge.
 * @param {'default'|'success'|'warning'|'danger'|'info'|'muted'} variant
 */
const variants = {
  default: { color: 'var(--teal-light)',     bg: 'var(--teal-dim)' },
  success: { color: 'var(--success)',        bg: 'var(--success-dim)' },
  warning: { color: 'var(--amber)',          bg: 'var(--amber-dim)' },
  danger:  { color: 'var(--danger)',         bg: 'var(--danger-dim)' },
  info:    { color: '#60A5FA',               bg: 'rgba(96,165,250,0.12)' },
  muted:   { color: 'var(--text-secondary)', bg: 'rgba(136,153,170,0.1)' },
}

export default function Badge({ children, variant = 'default', className, dot = false }) {
  const v = variants[variant] ?? variants.default
  return (
    <span
      className={clsx('inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium', className)}
      style={{ color: v.color, background: v.bg, fontFamily: 'var(--font-mono)', letterSpacing: '0.03em' }}
    >
      {dot && (
        <span
          style={{ width: 5, height: 5, borderRadius: '50%', background: v.color, flexShrink: 0 }}
        />
      )}
      {children}
    </span>
  )
}
