import clsx from 'clsx'

/**
 * Base card surface.
 * @param {string}  [className]
 * @param {boolean} [hover]     - Adds hover lift effect
 * @param {boolean} [glow]      - Adds teal glow on hover
 */
export default function Card({ children, className, hover = false, glow = false, style, ...props }) {
  return (
    <div
      className={clsx('rounded-xl transition-all duration-200', className)}
      style={{
        background: 'var(--card)',
        border: '1px solid var(--border)',
        ...(hover && { cursor: 'pointer' }),
        ...style,
      }}
      onMouseEnter={(e) => {
        if (hover) {
          e.currentTarget.style.background = 'var(--card-hover)'
          e.currentTarget.style.transform = 'translateY(-1px)'
          if (glow) e.currentTarget.style.boxShadow = 'var(--shadow-teal)'
        }
      }}
      onMouseLeave={(e) => {
        if (hover) {
          e.currentTarget.style.background = 'var(--card)'
          e.currentTarget.style.transform = ''
          e.currentTarget.style.boxShadow = ''
        }
      }}
      {...props}
    >
      {children}
    </div>
  )
}
