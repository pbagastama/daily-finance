import { cn } from '@/lib/utils'

interface ShimmerButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  shimmerColor?: string
}

export function ShimmerButton({
  children,
  className,
  shimmerColor = 'rgba(255,255,255,0.25)',
  ...props
}: ShimmerButtonProps) {
  return (
    <button
      className={cn(
        'relative inline-flex h-10 items-center justify-center overflow-hidden rounded-lg border border-white/20 px-6 text-sm font-medium text-primary-foreground backdrop-blur-sm transition-transform hover:scale-[1.02] active:scale-[0.98]',
        'bg-[linear-gradient(135deg,hsl(220_70%_50%)_0%,hsl(200_100%_60%)_100%)] shadow-glow',
        className,
      )}
      {...props}
    >
      <span
        className="absolute inset-0 animate-shimmer"
        style={{
          backgroundImage: `linear-gradient(90deg, transparent, ${shimmerColor}, transparent)`,
          backgroundSize: '200% 100%',
        }}
      />
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </button>
  )
}
