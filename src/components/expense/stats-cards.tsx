import { NumberTicker } from '@/components/magic-ui/number-ticker';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { KATEGORI_JAJAN } from '@/lib/constants';
import { cn, formatCurrency } from '@/lib/utils';
import type { ExpenseStats } from '@/types/expense';
import { Cookie, CreditCard, Layers, TrendingUp } from 'lucide-react';

interface StatsCardsProps {
  stats: ExpenseStats;
}

export function StatsCards({ stats }: StatsCardsProps) {
  const topCategory = stats.byCategory[0];
  const topPlatform = stats.byPlatform[0];
  const topKategoriJajan = stats.byKategoriJajan.find((item) =>
    (KATEGORI_JAJAN as readonly string[]).includes(item.kategoriJajan),
  );

  const cards = [
    {
      title: 'Total Pengeluaran',
      value: (
        <NumberTicker
          value={stats.total}
          className='text-[clamp(1.35rem,5vw,1.75rem)] font-bold leading-tight'
        />
      ),
      subtitle: `${stats.count} transaksi`,
      icon: TrendingUp,
      hero: true,
    },
    {
      title: 'Platform Terbesar',
      value: topPlatform ? formatCurrency(topPlatform.total) : '-',
      subtitle: topPlatform?.platform ?? 'Belum ada data',
      icon: CreditCard,
      hero: false,
    },
    {
      title: 'Kategori Terbesar',
      value: topCategory ? formatCurrency(topCategory.total) : '-',
      subtitle: topCategory?.kategori ?? 'Belum ada data',
      icon: Layers,
      hero: false,
    },
    {
      title: 'Jajan Terbesar',
      value: topKategoriJajan ? formatCurrency(topKategoriJajan.total) : '-',
      subtitle: topKategoriJajan?.kategoriJajan ?? 'Belum ada data',
      icon: Cookie,
      hero: false,
    },
  ];

  return (
    <div className='grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4'>
      {cards.map((card, index) => (
        <Card
          key={card.title}
          className={cn(
            'animate-fade-up',
            card.hero &&
              'col-span-2 border-primary/30 bg-primary/8 shadow-[0_8px_40px_hsl(var(--primary)/0.18)] xl:col-span-1',
            card.hero &&
              'hover:border-primary/40 hover:shadow-[0_12px_48px_hsl(var(--primary)/0.22)]',
          )}
          style={{ animationDelay: `${index * 60}ms` }}>
          <div aria-hidden className='glass-shine' />
          {card.hero && (
            <div
              aria-hidden
              className='pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-primary/20 blur-2xl'
            />
          )}

          <CardHeader className='flex flex-row items-start justify-between space-y-0 p-4 pb-2 md:p-6 md:pb-2'>
            <CardTitle className='text-xs font-medium leading-snug text-muted-foreground md:text-sm'>
              {card.title}
            </CardTitle>
            <div
              className={cn(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border backdrop-blur-md',
                'border-white/15 bg-white/10 dark:border-white/10 dark:bg-white/5',
                card.hero && 'border-primary/25 bg-primary/15',
              )}>
              <card.icon className='h-4 w-4 text-primary' />
            </div>
          </CardHeader>

          <CardContent className='p-4 pt-0 md:p-6 md:pt-0'>
            <div
              className={cn(
                'font-bold leading-tight',
                card.hero
                  ? 'text-[clamp(1.35rem,5vw,1.75rem)]'
                  : 'truncate text-sm md:text-xl',
              )}>
              {card.value}
            </div>
            <p className='mt-1 truncate text-[11px] text-muted-foreground md:text-xs'>
              {card.subtitle}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
