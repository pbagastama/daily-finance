import { useEffect, useMemo, useRef, useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { toast, Toaster } from 'sonner'
import { DotPattern } from '@/components/magic-ui/dot-pattern'
import {
  useExpenseFiltersState,
} from '@/components/expense/expense-filters'
import { ExpenseFormDialog } from '@/components/expense/expense-form-dialog'
import { CreateSheetDialog } from '@/components/expense/create-sheet-dialog'
import { DeleteExpenseDialog } from '@/components/expense/delete-expense-dialog'
import { Header } from '@/components/layout/header'
import { MobileBottomNav } from '@/components/layout/mobile-bottom-nav'
import { ThemeProvider } from '@/hooks/use-theme'
import { useExpenses } from '@/hooks/use-expenses'
import { useCategories } from '@/hooks/use-categories'
import { useSheetTabs } from '@/hooks/use-sheet-tabs'
import {
  getDefaultSheetTab,
  resolveSheetTabName,
} from '@/lib/constants'
import { HomePage } from '@/pages/home'
import { ImportPage } from '@/pages/import'
import type { Expense, ExpenseInput } from '@/types/expense'

const queryClient = new QueryClient()

function HashImportRedirect() {
  const navigate = useNavigate()

  useEffect(() => {
    const hash = window.location.hash.replace(/^#\/?/, '')
    if (hash === 'import') {
      navigate('/import', { replace: true })
    }
  }, [navigate])

  return null
}

function FinanceLayout() {
  const location = useLocation()
  const isImportPage = location.pathname === '/import'
  const { tabs, createSheet, isCreating: isCreatingSheet, ensureTabInList, refetch: refetchTabs } =
    useSheetTabs()
  const [activeSheet, setActiveSheet] = useState<string>(() => getDefaultSheetTab())
  const [activeTab, setActiveTab] = useState<'list' | 'summary'>('list')
  const [filters, setFilters] = useExpenseFiltersState()
  const [formOpen, setFormOpen] = useState(false)
  const [addMonthOpen, setAddMonthOpen] = useState(false)
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deletingExpense, setDeletingExpense] = useState<Expense | null>(null)
  const hasSyncedDefaultSheet = useRef(false)

  const {
    expenses,
    stats,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
    writeEnabled,
    createExpense,
    batchCreateExpenses,
    updateExpense,
    deleteExpense,
    isCreating,
    isBatchCreating,
    isUpdating,
    isDeleting,
  } = useExpenses(activeSheet)

  const expenseCategories = useMemo(
    () => expenses.map((item) => item.kategori),
    [expenses],
  )
  const { categories, addCategory } = useCategories(expenseCategories)

  useEffect(() => {
    if (tabs.length === 0) return

    if (!hasSyncedDefaultSheet.current) {
      setActiveSheet(getDefaultSheetTab(tabs))
      hasSyncedDefaultSheet.current = true
      return
    }

    setActiveSheet((current) => {
      if (tabs.includes(current)) return current
      const resolved = resolveSheetTabName(current, tabs)
      if (tabs.includes(resolved)) return resolved
      return getDefaultSheetTab(tabs)
    })
  }, [tabs])

  useEffect(() => {
    setFilters((current) => ({ ...current, kategoriJajan: 'all' }))
  }, [activeSheet, setFilters])

  async function handleSubmit(data: ExpenseInput) {
    try {
      if (editingExpense) {
        await updateExpense({ rowIndex: editingExpense.rowIndex, data })
        toast.success('Pengeluaran berhasil diperbarui')
      } else {
        await createExpense(data)
        toast.success('Pengeluaran berhasil ditambahkan')
      }
      setEditingExpense(null)
    } catch (submitError) {
      toast.error(
        submitError instanceof Error
          ? submitError.message
          : 'Gagal menyimpan data'
      )
      throw submitError
    }
  }

  function openDeleteDialog(expense: Expense) {
    setDeletingExpense(expense)
    setDeleteOpen(true)
  }

  async function handleConfirmDelete() {
    if (!deletingExpense) return

    try {
      await deleteExpense(deletingExpense.rowIndex)
      toast.success('Pengeluaran dihapus')
      setDeletingExpense(null)
    } catch (deleteError) {
      toast.error(
        deleteError instanceof Error
          ? deleteError.message
          : 'Gagal menghapus data',
      )
      throw deleteError
    }
  }

  function openCreateForm() {
    setEditingExpense(null)
    setFormOpen(true)
  }

  function openEditForm(expense: Expense) {
    setEditingExpense(expense)
    setFormOpen(true)
  }

  const templateSheet = tabs[tabs.length - 1] ?? 'Juni 2026'

  function openAddMonthDialog() {
    setAddMonthOpen(true)
  }

  async function handleCreateMonth(sheetName: string) {
    if (tabs.includes(sheetName)) {
      ensureTabInList(sheetName)
      setActiveSheet(sheetName)
      toast.info(`Sheet "${sheetName}" sudah ada — dialihkan ke tab tersebut`)
      return
    }

    try {
      await createSheet({ sheetName, templateSheet })
      ensureTabInList(sheetName)
      await refetchTabs()
      setActiveSheet(sheetName)
      toast.success(`Sheet "${sheetName}" berhasil dibuat`)
    } catch (createError) {
      const message =
        createError instanceof Error ? createError.message : 'Gagal membuat sheet baru'

      if (/sudah ada|already exists/i.test(message)) {
        ensureTabInList(sheetName)
        await refetchTabs()
        setActiveSheet(sheetName)
        toast.info(`Sheet "${sheetName}" sudah ada — ditambahkan ke daftar bulan`)
        return
      }

      toast.error(message)
      throw createError
    }
  }

  return (
    <div className='relative flex min-h-screen flex-col overflow-hidden'>
      <HashImportRedirect />
      <DotPattern className='opacity-40' />

      <Header
        activeSheet={activeSheet}
        isFetching={isFetching}
        writeEnabled={writeEnabled}
        onRefresh={() => refetch()}
      />

      <main
        className={`relative z-10 mx-auto w-full max-w-6xl flex-1 space-y-4 px-4 py-4 md:space-y-6 md:px-6 md:py-8 md:pb-8 ${
          isImportPage ? 'pb-8' : 'pb-28'
        }`}>
        <Routes>
          <Route
            path='/'
            element={
              <HomePage
                tabs={tabs}
                activeSheet={activeSheet}
                onSheetChange={setActiveSheet}
                writeEnabled={writeEnabled}
                isCreatingSheet={isCreatingSheet}
                onAddMonth={openAddMonthDialog}
                onAddExpense={openCreateForm}
                isLoading={isLoading}
                isError={isError}
                error={error instanceof Error ? error : null}
                stats={stats}
                expenses={expenses}
                filters={filters}
                onFiltersChange={setFilters}
                categories={categories}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                isDeleting={isDeleting}
                onEdit={openEditForm}
                onDelete={openDeleteDialog}
              />
            }
          />
          <Route
            path='/import'
            element={
              <ImportPage
                activeSheet={activeSheet}
                tabs={tabs}
                categories={categories}
                existingExpenses={expenses}
                writeEnabled={writeEnabled}
                isSubmitting={isBatchCreating}
                onSheetChange={setActiveSheet}
                onSubmit={batchCreateExpenses}
              />
            }
          />
          <Route path='*' element={<Navigate to='/' replace />} />
        </Routes>
      </main>

      {!isImportPage && (
        <MobileBottomNav
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onAdd={openCreateForm}
          addDisabled={!writeEnabled}
        />
      )}

      <ExpenseFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        expense={editingExpense}
        activeSheet={activeSheet}
        categories={categories}
        addCategory={addCategory}
        writeEnabled={writeEnabled}
        isSubmitting={isCreating || isUpdating}
        onSubmit={handleSubmit}
      />

      <CreateSheetDialog
        open={addMonthOpen}
        onOpenChange={setAddMonthOpen}
        existingTabs={tabs}
        templateSheet={templateSheet}
        writeEnabled={writeEnabled}
        isSubmitting={isCreatingSheet}
        onConfirm={handleCreateMonth}
      />

      <DeleteExpenseDialog
        open={deleteOpen}
        onOpenChange={(open) => {
          setDeleteOpen(open)
          if (!open) setDeletingExpense(null)
        }}
        expense={deletingExpense}
        isDeleting={isDeleting}
        onConfirm={handleConfirmDelete}
      />

      <Toaster richColors position='top-center' />
    </div>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <BrowserRouter>
          <FinanceLayout />
        </BrowserRouter>
      </ThemeProvider>
    </QueryClientProvider>
  )
}
