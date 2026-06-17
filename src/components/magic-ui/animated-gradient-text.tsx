import { cn } from '@/lib/utils'

interface AnimatedGradientTextProps {
  children: React.ReactNode
  className?: string
}

export function AnimatedGradientText({ children, className }: AnimatedGradientTextProps) {
  return (
    <span
      className={cn(
        'inline-block bg-[length:200%_auto] animate-gradient bg-clip-text text-transparent',
        'bg-[linear-gradient(135deg,hsl(220_70%_50%)_0%,hsl(200_100%_60%)_50%,hsl(220_70%_50%)_100%)]',
        className,
      )}
    >
      {children}
    </span>
  )
}
