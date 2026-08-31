import type { Dispatch, SetStateAction } from 'react'
import { Link } from 'react-router-dom'
import { LayoutList, PieChart, Plus, CalendarPlus, FileUp } from 'lucide-react'
import {
  ExpenseFiltersBar,
  useFilteredExpenses,
  type ExpenseFilters,
} from '@/components/expense/expense-filters'
import { ExpenseList } from '@/components/expense/expense-list'
import { SheetSelector } from '@/components/expense/sheet-selector'
import { StatsCards } from '@/components/expense/stats-cards'
import { SummaryCharts } from '@/components/expense/summary-charts'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { sheetHasKategoriJajan } from '@/lib/constants'
import type { Expense, ExpenseStats } from '@/types/expense'

interface HomePageProps {
  tabs: string[]
  activeSheet: string
  onSheetChange: (sheet: string) => void
  writeEnabled: boolean
  isCreatingSheet: boolean
  onAddMonth: () => void
  onAddExpense: () => void
  isLoading: boolean
  isError: boolean
  error: Error | null
  stats: ExpenseStats
  expenses: Expense[]
  filters: ExpenseFilters
  onFiltersChange: Dispatch<SetStateAction<ExpenseFilters>>
  categories: string[]
  activeTab: 'list' | 'summary'
  onTabChange: (tab: 'list' | 'summary') => void
  isDeleting: boolean
  onEdit: (expense: Expense) => void
  onDelete: (expense: Expense) => void
}

export function HomePage({
  tabs,
  activeSheet,
  onSheetChange,
  writeEnabled,
  isCreatingSheet,
  onAddMonth,
  onAddExpense,
  isLoading,
  isError,
  error,
  stats,
  expenses,
  filters,
  onFiltersChange,
  categories,
  activeTab,
  onTabChange,
  isDeleting,
  onEdit,
  onDelete,
}: HomePageProps) {
  const filteredExpenses = useFilteredExpenses<Expense>(expenses, filters)
  const showKategoriJajanFilter = sheetHasKategoriJajan(activeSheet)

  return (
    <>
      <div className='flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between'>
        <div className='min-w-0 space-y-1'>
          <h2 className='text-xl font-bold tracking-tight md:text-2xl'>
            Ringkasan Pengeluaran
          </h2>
          <p className='text-xs text-muted-foreground md:text-sm'>
            Auto-sync setiap 30 detik
          </p>
        </div>
        <div className='flex items-center gap-2'>
          <SheetSelector
            tabs={tabs}
            value={activeSheet}
            onChange={onSheetChange}
          />
          <Button
            variant='outline'
            asChild
            className='shrink-0 px-3 md:px-4'>
            <Link to='/import' aria-label='Impor mutasi'>
              <FileUp className='h-4 w-4' />
              <span className='hidden sm:inline'>Impor</span>
            </Link>
          </Button>
          <Button
            variant='outline'
            onClick={onAddMonth}
            disabled={!writeEnabled || isCreatingSheet}
            className='hidden shrink-0 md:inline-flex'>
            <CalendarPlus className='h-4 w-4' />
            {isCreatingSheet ? 'Membuat...' : 'Bulan Baru'}
          </Button>
          <Button
            onClick={onAddExpense}
            disabled={!writeEnabled}
            className='hidden shrink-0 md:inline-flex'>
            <Plus className='h-4 w-4' />
            Tambah
          </Button>
        </div>
      </div>

      {!writeEnabled && (
        <div className='glass-alert-warning px-3 py-2.5 text-xs text-amber-700 md:px-4 md:py-3 md:text-sm dark:text-amber-300'>
          Mode baca saja. Deploy Apps Script & set{' '}
          <code>VITE_APPS_SCRIPT_URL</code> untuk menulis data.
        </div>
      )}

      {isLoading ? (
        <div className='py-16 text-center text-sm text-muted-foreground md:py-20'>
          Memuat data dari Google Sheets...
        </div>
      ) : isError ? (
        <div className='glass-alert-error px-3 py-2.5 text-xs text-destructive md:px-4 md:py-3 md:text-sm'>
          {error instanceof Error ? error.message : 'Gagal memuat data'}
        </div>
      ) : (
        <>
          <StatsCards stats={stats} />

          <Tabs
            value={activeTab}
            onValueChange={(value) => onTabChange(value as 'list' | 'summary')}
            className='space-y-3 md:space-y-4'>
            <TabsList className='hidden w-full max-w-sm md:inline-flex'>
              <TabsTrigger value='list' className='flex-1'>
                <LayoutList className='h-4 w-4 shrink-0' />
                Daftar
              </TabsTrigger>
              <TabsTrigger value='summary' className='flex-1'>
                <PieChart className='h-4 w-4 shrink-0' />
                Ringkasan
              </TabsTrigger>
            </TabsList>

            <TabsContent value='list' className='mt-0 space-y-3 md:space-y-4'>
              <ExpenseFiltersBar
                filters={filters}
                onChange={onFiltersChange}
                categories={categories}
                showKategoriJajan={showKategoriJajanFilter}
              />
              <ExpenseList
                expenses={filteredExpenses}
                dateSort={filters.dateSort}
                onDateSortChange={(dateSort) =>
                  onFiltersChange((current) => ({ ...current, dateSort }))
                }
                writeEnabled={writeEnabled}
                isDeleting={isDeleting}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            </TabsContent>

            <TabsContent value='summary' className='mt-0'>
              <SummaryCharts stats={stats} />
            </TabsContent>
          </Tabs>
        </>
      )}
    </>
  )
}
