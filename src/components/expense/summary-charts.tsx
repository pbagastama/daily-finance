import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatCurrency } from '@/lib/utils'
import type { ExpenseStats } from '@/types/expense'

interface SummaryChartsProps {
  stats: ExpenseStats
}

function ProgressBar({ label, amount, total, colorClass }: { label: string; amount: number; total: number; colorClass: string }) {
  const percentage = total > 0 ? (amount / total) * 100 : 0

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs md:text-sm">
        <span className="min-w-0 truncate font-medium">{label}</span>
        <span className="shrink-0 text-muted-foreground">{formatCurrency(amount)}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted md:h-2">
        <div className={`h-full rounded-full transition-all duration-700 ${colorClass}`} style={{ width: `${percentage}%` }} />
      </div>
    </div>
  )
}

export function SummaryCharts({ stats }: SummaryChartsProps) {
  const categoryColors = [
    'bg-primary',
    'bg-accent',
    'bg-blue-500',
    'bg-violet-500',
    'bg-emerald-500',
    'bg-amber-500',
    'bg-rose-500',
    'bg-cyan-500',
  ]

  const hasKategoriJajan = stats.byKategoriJajan.length > 0

  return (
    <div className="grid gap-3 md:gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader className="p-4 pb-2 md:p-6 md:pb-2">
          <CardTitle className="text-base md:text-lg">Per Kategori</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 p-4 pt-0 md:space-y-4 md:p-6 md:pt-0">
          {stats.byCategory.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada data kategori.</p>
          ) : (
            stats.byCategory.map((item, index) => (
              <ProgressBar
                key={item.kategori}
                label={item.kategori}
                amount={item.total}
                total={stats.total}
                colorClass={categoryColors[index % categoryColors.length]}
              />
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="p-4 pb-2 md:p-6 md:pb-2">
          <CardTitle className="text-base md:text-lg">Per Platform</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 p-4 pt-0 md:space-y-4 md:p-6 md:pt-0">
          {stats.byPlatform.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada data platform.</p>
          ) : (
            stats.byPlatform.map((item, index) => (
              <ProgressBar
                key={item.platform}
                label={item.platform}
                amount={item.total}
                total={stats.total}
                colorClass={categoryColors[(index + 2) % categoryColors.length]}
              />
            ))
          )}
        </CardContent>
      </Card>

      {hasKategoriJajan && (
        <Card className="lg:col-span-2">
          <CardHeader className="p-4 pb-2 md:p-6 md:pb-2">
            <CardTitle className="text-base md:text-lg">Per Kategori Jajan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 p-4 pt-0 md:space-y-4 md:p-6 md:pt-0">
            {stats.byKategoriJajan.map((item, index) => (
              <ProgressBar
                key={item.kategoriJajan}
                label={item.kategoriJajan}
                amount={item.total}
                total={stats.byKategoriJajan.reduce((sum, entry) => sum + entry.total, 0)}
                colorClass={categoryColors[(index + 4) % categoryColors.length]}
              />
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
