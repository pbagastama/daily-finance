import { useMemo, useState } from 'react'
import { ArrowDownAZ, ArrowUpAZ, Filter, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { CATEGORIES, PLATFORMS } from '@/lib/constants'
import { cn } from '@/lib/utils'

export type DateSortOrder = 'desc' | 'asc'

export interface ExpenseFilters {
  search: string
  platform: string
  kategori: string
  dateSort: DateSortOrder
}

interface ExpenseFiltersBarProps {
  filters: ExpenseFilters
  onChange: (filters: ExpenseFilters) => void
}

export function ExpenseFiltersBar({ filters, onChange }: ExpenseFiltersBarProps) {
  const [showFilters, setShowFilters] = useState(false)
  const hasActiveFilters = filters.platform !== 'all' || filters.kategori !== 'all'

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Cari keterangan..."
            className="h-10 pl-9"
            value={filters.search}
            onChange={(event) => onChange({ ...filters, search: event.target.value })}
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className={cn('h-10 w-10 shrink-0 md:hidden', hasActiveFilters && 'border-primary text-primary')}
          onClick={() => setShowFilters((current) => !current)}
          aria-label="Toggle filter"
        >
          <Filter className="h-4 w-4" />
        </Button>
      </div>

      <div
        className={cn(
          'grid gap-2 md:grid-cols-3',
          showFilters ? 'grid' : 'hidden md:grid',
        )}
      >
        <Select
          value={filters.dateSort}
          onValueChange={(dateSort) => onChange({ ...filters, dateSort: dateSort as DateSortOrder })}
        >
          <SelectTrigger className="h-10">
            <SelectValue placeholder="Urutkan tanggal" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="desc">
              <span className="flex items-center gap-2">
                <ArrowDownAZ className="h-3.5 w-3.5" />
                Terbaru dulu
              </span>
            </SelectItem>
            <SelectItem value="asc">
              <span className="flex items-center gap-2">
                <ArrowUpAZ className="h-3.5 w-3.5" />
                Terlama dulu
              </span>
            </SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={filters.platform}
          onValueChange={(platform) => onChange({ ...filters, platform })}
        >
          <SelectTrigger className="h-10">
            <SelectValue placeholder="Semua Platform" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Platform</SelectItem>
            {PLATFORMS.map((platform) => (
              <SelectItem key={platform} value={platform}>
                {platform}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={filters.kategori}
          onValueChange={(kategori) => onChange({ ...filters, kategori })}
        >
          <SelectTrigger className="h-10">
            <SelectValue placeholder="Semua Kategori" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Kategori</SelectItem>
            {CATEGORIES.map((kategori) => (
              <SelectItem key={kategori} value={kategori}>
                {kategori}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {hasActiveFilters && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 px-2 text-xs text-muted-foreground md:hidden"
          onClick={() => onChange({ ...filters, platform: 'all', kategori: 'all' })}
        >
          <X className="mr-1 h-3 w-3" />
          Reset filter
        </Button>
      )}
    </div>
  )
}

export function useFilteredExpenses<
  T extends { keterangan: string; platform: string; kategori: string; tanggal: Date },
>(expenses: T[], filters: ExpenseFilters) {
  return useMemo(() => {
    const filtered = expenses.filter((expense) => {
      const matchesSearch = expense.keterangan
        .toLowerCase()
        .includes(filters.search.trim().toLowerCase())
      const matchesPlatform = filters.platform === 'all' || expense.platform === filters.platform
      const matchesKategori = filters.kategori === 'all' || expense.kategori === filters.kategori
      return matchesSearch && matchesPlatform && matchesKategori
    })

    return [...filtered].sort((a, b) => {
      const diff = a.tanggal.getTime() - b.tanggal.getTime()
      return filters.dateSort === 'asc' ? diff : -diff
    })
  }, [expenses, filters])
}

export function useExpenseFiltersState() {
  return useState<ExpenseFilters>({
    search: '',
    platform: 'all',
    kategori: 'all',
    dateSort: 'desc',
  })
}
