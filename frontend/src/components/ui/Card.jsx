import clsx from 'clsx'

/**
 * @param {boolean} [hover]  - Adds hover lift + glow
 * @param {boolean} [glow]   - Adds teal glow on hover
 * @param {boolean} [flat]   - Removes shadow, border only
 */
export default function Card({ children, className, hover = false, glow = false, flat = false, style, ...props }) {
  return (
    <div
      className={clsx(
        'rounded-2xl transition-all duration-200',
        hover && 'cursor-pointer',
        className,
      )}
      style={{
        background: 'var(--card)',
        boxShadow: flat ? 'none' : 'var(--shadow-card)',
        border: '1px solid var(--border)',
        ...style,
      }}
      onMouseEnter={(e) => {
        if (hover) {
          e.currentTarget.style.background = 'var(--card-hover)'
          e.currentTarget.style.transform = 'translateY(-2px)'
          e.currentTarget.style.boxShadow = glow ? 'var(--shadow-teal)' : 'var(--shadow-md)'
        }
      }}
      onMouseLeave={(e) => {
        if (hover) {
          e.currentTarget.style.background = 'var(--card)'
          e.currentTarget.style.transform = ''
          e.currentTarget.style.boxShadow = flat ? 'none' : 'var(--shadow-card)'
        }
      }}
      {...props}
    >
      {children}
    </div>
  )
}
