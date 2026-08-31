import { Link } from 'react-router-dom'
import { RefreshCw, Wallet } from 'lucide-react'
import { AnimatedGradientText } from '@/components/magic-ui/animated-gradient-text'
import { ThemeToggle } from '@/components/layout/theme-toggle'
import { Button } from '@/components/ui/button'

interface HeaderProps {
  activeSheet: string
  isFetching: boolean
  writeEnabled: boolean
  onRefresh: () => void
}

export function Header({ activeSheet, isFetching, writeEnabled, onRefresh }: HeaderProps) {
  return (
    <header className="glass-nav sticky top-0 z-40 border-b">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 md:h-16 md:px-6">
        <Link to="/" className="flex min-w-0 items-center gap-2.5 md:gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-primary backdrop-blur-md md:h-10 md:w-10 dark:border-white/10 dark:bg-white/5">
            <Wallet className="h-4 w-4 md:h-5 md:w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold tracking-tight md:text-lg">
              <span className="md:hidden">Finance Tracker</span>
              <span className="hidden md:inline">
                <AnimatedGradientText>Daily Finance Tracker</AnimatedGradientText>
              </span>
            </h1>
            <p className="truncate text-[11px] text-muted-foreground md:text-xs">
              {activeSheet}
              <span className="hidden sm:inline"> · Google Sheets</span>
            </p>
          </div>
        </Link>

        <div className="flex shrink-0 items-center gap-1.5 md:gap-2">
          <span
            className="hidden h-2 w-2 rounded-full sm:inline-block"
            title={writeEnabled ? 'Read & Write' : 'Read Only'}
            style={{ backgroundColor: writeEnabled ? 'hsl(142 76% 36%)' : 'hsl(var(--muted-foreground))' }}
          />
          <span className="hidden rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] font-medium text-primary backdrop-blur-sm sm:inline dark:border-white/10 dark:bg-white/5">
            {writeEnabled ? 'Read & Write' : 'Read Only'}
          </span>
          <Button variant="outline" size="icon" className="h-9 w-9" onClick={onRefresh} disabled={isFetching}>
            <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
          </Button>
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}
