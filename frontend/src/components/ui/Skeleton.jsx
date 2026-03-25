import clsx from 'clsx'

/** Animated loading skeleton block */
export default function Skeleton({ className, style }) {
  return (
    <div
      className={clsx('rounded-lg animate-pulse', className)}
      style={{ background: 'var(--card)', ...style }}
    />
  )
}

/** Full card skeleton */
export function CardSkeleton({ rows = 3 }) {
  return (
    <div className="rounded-xl p-5" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
      <Skeleton className="h-4 w-1/3 mb-4" />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-3 w-full mb-2" style={{ opacity: 1 - i * 0.2 }} />
      ))}
    </div>
  )
}
