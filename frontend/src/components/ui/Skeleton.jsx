import clsx from 'clsx'

export default function Skeleton({ className, style }) {
  return (
    <div
      className={clsx('rounded-lg skeleton-shimmer', className)}
      style={{ background: 'var(--surface)', ...style }}
    />
  )
}

export function CardSkeleton({ rows = 3 }) {
  return (
    <div className="rounded-2xl p-5" style={{ background: 'var(--card)', boxShadow: 'var(--shadow-card)', border: '1px solid var(--border)' }}>
      <Skeleton className="h-4 w-1/3 mb-4" />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-3 w-full mb-2" style={{ opacity: 1 - i * 0.2 }} />
      ))}
    </div>
  )
}
