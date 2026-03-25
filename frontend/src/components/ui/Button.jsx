import { motion } from 'framer-motion'
import clsx from 'clsx'

const variants = {
  primary:   { background: 'var(--teal)',        color: '#fff',                   border: 'none',                          shadow: 'var(--shadow-sm)' },
  secondary: { background: 'var(--surface)',     color: 'var(--text-primary)',     border: '1px solid var(--border)',       shadow: 'var(--shadow-xs)' },
  ghost:     { background: 'transparent',        color: 'var(--text-secondary)',   border: '1px solid var(--border-dim)',   shadow: 'none' },
  danger:    { background: 'var(--danger)',       color: '#fff',                   border: 'none',                          shadow: 'var(--shadow-sm)' },
}

const sizes = {
  sm: 'px-3 py-1.5 text-xs rounded-lg',
  md: 'px-4 py-2 text-sm rounded-xl',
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
  const v = variants[variant] ?? variants.primary
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      whileHover={{ scale: 1.01 }}
      className={clsx(
        'font-medium inline-flex items-center gap-2 transition-all cursor-pointer',
        'disabled:opacity-40 disabled:cursor-not-allowed disabled:scale-100',
        sizes[size],
        className,
      )}
      style={{
        ...v,
        boxShadow: v.shadow,
        fontFamily: 'var(--font-sans)',
      }}
      disabled={disabled}
      {...props}
    >
      {children}
    </motion.button>
  )
}
