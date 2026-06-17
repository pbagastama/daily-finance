import { NumberTicker } from '@/components/magic-ui/number-ticker'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn, formatCurrency } from '@/lib/utils'
import type { ExpenseStats } from '@/types/expense'
import { CreditCard, Layers, Receipt, TrendingUp } from 'lucide-react'

interface StatsCardsProps {
  stats: ExpenseStats
}

export function StatsCards({ stats }: StatsCardsProps) {
  const topCategory = stats.byCategory[0]
  const topPlatform = stats.byPlatform[0]

  const cards = [
    {
      title: 'Total Pengeluaran',
      value: <NumberTicker value={stats.total} className="text-[clamp(1.35rem,5vw,1.75rem)] font-bold leading-tight" />,
      subtitle: `${stats.count} transaksi`,
      icon: TrendingUp,
      hero: true,
    },
    {
      title: 'Kategori Terbesar',
      value: topCategory ? formatCurrency(topCategory.total) : '-',
      subtitle: topCategory?.kategori ?? 'Belum ada data',
      icon: Layers,
      hero: false,
    },
    {
      title: 'Platform Terbesar',
      value: topPlatform ? formatCurrency(topPlatform.total) : '-',
      subtitle: topPlatform?.platform ?? 'Belum ada data',
      icon: CreditCard,
      hero: false,
    },
    {
      title: 'Rata-rata',
      value: stats.count ? formatCurrency(stats.total / stats.count) : '-',
      subtitle: 'Per transaksi',
      icon: Receipt,
      hero: false,
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
      {cards.map((card, index) => (
        <Card
          key={card.title}
          className={cn(
            'animate-fade-up overflow-hidden',
            card.hero && 'col-span-2 border-primary/20 bg-primary/[0.04] xl:col-span-1',
          )}
          style={{ animationDelay: `${index * 60}ms` }}
        >
          <CardHeader className="flex flex-row items-start justify-between space-y-0 p-4 pb-2 md:p-6 md:pb-2">
            <CardTitle className="text-xs font-medium leading-snug text-muted-foreground md:text-sm">
              {card.title}
            </CardTitle>
            <card.icon className="h-4 w-4 shrink-0 text-primary" />
          </CardHeader>
          <CardContent className="p-4 pt-0 md:p-6 md:pt-0">
            <div
              className={cn(
                'font-bold leading-tight',
                card.hero
                  ? 'text-[clamp(1.35rem,5vw,1.75rem)]'
                  : 'truncate text-sm md:text-xl',
              )}
            >
              {card.value}
            </div>
            <p className="mt-1 truncate text-[11px] text-muted-foreground md:text-xs">{card.subtitle}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
