import clsx from 'clsx'

const variants = {
  default: { color: 'var(--teal-light)',     bg: 'var(--teal-dim)' },
  success: { color: 'var(--success)',        bg: 'var(--success-dim)' },
  warning: { color: 'var(--amber)',          bg: 'var(--amber-dim)' },
  danger:  { color: 'var(--danger)',         bg: 'var(--danger-dim)' },
  info:    { color: '#3B82F6',               bg: 'rgba(59,130,246,0.08)' },
  muted:   { color: 'var(--text-secondary)', bg: 'var(--surface)' },
}

export default function Badge({ children, variant = 'default', className, dot = false }) {
  const v = variants[variant] ?? variants.default
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium',
        className,
      )}
      style={{
        color: v.color,
        background: v.bg,
        fontFamily: 'var(--font-mono)',
        letterSpacing: '0.03em',
      }}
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
