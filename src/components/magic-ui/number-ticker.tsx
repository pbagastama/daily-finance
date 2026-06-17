import { useEffect, useRef } from 'react'
import { cn, formatCurrency } from '@/lib/utils'

interface NumberTickerProps {
  value: number
  className?: string
}

export function NumberTicker({ value, className }: NumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const node = ref.current
    if (!node) return

    const start = Number(node.dataset.value ?? 0)
    const end = value
    const duration = 700
    const startTime = performance.now()

    function animate(now: number) {
      const progress = Math.min((now - startTime) / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      const current = start + (end - start) * eased
      node!.textContent = formatCurrency(current)
      if (progress < 1) requestAnimationFrame(animate)
    }

    requestAnimationFrame(animate)
    node.dataset.value = String(end)
  }, [value])

  return (
    <span ref={ref} className={cn('tabular-nums', className)} data-value={value}>
      {formatCurrency(value)}
    </span>
  )
}
