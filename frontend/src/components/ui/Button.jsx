import { motion } from 'framer-motion'
import clsx from 'clsx'

/**
 * Primary button with Framer Motion tap feedback.
 * @param {'primary'|'secondary'|'ghost'|'danger'} variant
 * @param {'sm'|'md'|'lg'} size
 */
const variants = {
  primary:   { background: 'var(--teal)',    color: '#fff',                   border: 'none' },
  secondary: { background: 'var(--card)',    color: 'var(--text-primary)',     border: '1px solid var(--border)' },
  ghost:     { background: 'transparent',   color: 'var(--text-secondary)',   border: '1px solid var(--border-dim)' },
  danger:    { background: 'var(--danger)',  color: '#fff',                   border: 'none' },
}

const sizes = {
  sm: 'px-3 py-1.5 text-xs rounded-lg',
  md: 'px-4 py-2 text-sm rounded-lg',
  lg: 'px-6 py-3 text-base rounded-xl',
}

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  className,
  disabled,
  ...props
}) {
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      whileHover={{ brightness: 1.1 }}
      className={clsx('font-medium inline-flex items-center gap-2 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed', sizes[size], className)}
      style={{ ...variants[variant], fontFamily: 'var(--font-sans)' }}
      disabled={disabled}
      {...props}
    >
      {children}
    </motion.button>
  )
}
