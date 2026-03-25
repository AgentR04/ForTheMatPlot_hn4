import { useState, useEffect, useRef } from 'react'
import { useInView } from 'framer-motion'

/**
 * Animates a number from 0 to `target` once it enters the viewport.
 * Returns [displayValue, ref] — attach ref to the container element.
 * @param {number} target        - Final value
 * @param {number} duration      - Animation duration in ms (default 2000)
 * @param {number} [decimals]    - Decimal places in output (default 0)
 */
export function useCountUp(target, duration = 2000, decimals = 0) {
  const [count, setCount] = useState(0)
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, margin: '-60px' })

  useEffect(() => {
    if (!isInView) return
    let startTime = null
    const startValue = 0

    const step = (timestamp) => {
      if (!startTime) startTime = timestamp
      const elapsed = timestamp - startTime
      const progress = Math.min(elapsed / duration, 1)
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3)
      const current = startValue + (target - startValue) * eased
      setCount(parseFloat(current.toFixed(decimals)))
      if (progress < 1) requestAnimationFrame(step)
    }

    requestAnimationFrame(step)
  }, [isInView, target, duration, decimals])

  return [count, ref]
}
