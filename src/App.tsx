import { useEffect, useMemo, useRef, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LayoutList, PieChart, Plus, CalendarPlus, FileUp } from 'lucide-react';
import { toast, Toaster } from 'sonner';
import { DotPattern } from '@/components/magic-ui/dot-pattern';
import {
  ExpenseFiltersBar,
  useExpenseFiltersState,
  useFilteredExpenses,
} from '@/components/expense/expense-filters';
import { ExpenseFormDialog } from '@/components/expense/expense-form-dialog';
import { CreateSheetDialog } from '@/components/expense/create-sheet-dialog';
import { DeleteExpenseDialog } from '@/components/expense/delete-expense-dialog';
import { ExpenseList } from '@/components/expense/expense-list';
import { ImportExpensesPage } from '@/components/expense/import-expenses-page';
import { SheetSelector } from '@/components/expense/sheet-selector';
import { StatsCards } from '@/components/expense/stats-cards';
import { SummaryCharts } from '@/components/expense/summary-charts';
import { Header } from '@/components/layout/header';
import { MobileBottomNav } from '@/components/layout/mobile-bottom-nav';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ThemeProvider } from '@/hooks/use-theme';
import { useExpenses } from '@/hooks/use-expenses';
import { useCategories } from '@/hooks/use-categories';
import { useSheetTabs } from '@/hooks/use-sheet-tabs';
import {
  getDefaultSheetTab,
  resolveSheetTabName,
  sheetHasKategoriJajan,
} from '@/lib/constants';
import type { Expense, ExpenseInput } from '@/types/expense';

const queryClient = new QueryClient();

function FinanceDashboard() {
  const { tabs, createSheet, isCreating: isCreatingSheet, ensureTabInList, refetch: refetchTabs } =
    useSheetTabs();
  const [activeSheet, setActiveSheet] = useState<string>(() => getDefaultSheetTab());
  const [activeTab, setActiveTab] = useState<'list' | 'summary'>('list');
  const [activePage, setActivePage] = useState<'dashboard' | 'import'>('dashboard');
  const [filters, setFilters] = useExpenseFiltersState();
  const [formOpen, setFormOpen] = useState(false);
  const [addMonthOpen, setAddMonthOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingExpense, setDeletingExpense] = useState<Expense | null>(null);
  const hasSyncedDefaultSheet = useRef(false);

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
  } = useExpenses(activeSheet);

  const expenseCategories = useMemo(
    () => expenses.map((item) => item.kategori),
    [expenses],
  );
  const { categories, addCategory } = useCategories(expenseCategories);

  const filteredExpenses = useFilteredExpenses<Expense>(expenses, filters);
  const showKategoriJajanFilter = sheetHasKategoriJajan(activeSheet);

  useEffect(() => {
    if (tabs.length === 0) return;

    if (!hasSyncedDefaultSheet.current) {
      setActiveSheet(getDefaultSheetTab(tabs));
      hasSyncedDefaultSheet.current = true;
      return;
    }

    setActiveSheet((current) => {
      if (tabs.includes(current)) return current;
      const resolved = resolveSheetTabName(current, tabs);
      if (tabs.includes(resolved)) return resolved;
      return getDefaultSheetTab(tabs);
    });
  }, [tabs]);

  useEffect(() => {
    setFilters((current) => ({ ...current, kategoriJajan: 'all' }));
  }, [activeSheet, setFilters]);

  async function handleSubmit(data: ExpenseInput) {
    try {
      if (editingExpense) {
        await updateExpense({ rowIndex: editingExpense.rowIndex, data });
        toast.success('Pengeluaran berhasil diperbarui');
      } else {
        await createExpense(data);
        toast.success('Pengeluaran berhasil ditambahkan');
      }
      setEditingExpense(null);
    } catch (submitError) {
      toast.error(
        submitError instanceof Error
          ? submitError.message
          : 'Gagal menyimpan data'
      );
      throw submitError;
    }
  }

  function openDeleteDialog(expense: Expense) {
    setDeletingExpense(expense);
    setDeleteOpen(true);
  }

  async function handleConfirmDelete() {
    if (!deletingExpense) return;

    try {
      await deleteExpense(deletingExpense.rowIndex);
      toast.success('Pengeluaran dihapus');
      setDeletingExpense(null);
    } catch (deleteError) {
      toast.error(
        deleteError instanceof Error
          ? deleteError.message
          : 'Gagal menghapus data',
      );
      throw deleteError;
    }
  }

  function openCreateForm() {
    setEditingExpense(null);
    setFormOpen(true);
  }

  function openEditForm(expense: Expense) {
    setEditingExpense(expense);
    setFormOpen(true);
  }

  const templateSheet = tabs[tabs.length - 1] ?? 'Juni 2026';

  function openAddMonthDialog() {
    setAddMonthOpen(true);
  }

  async function handleCreateMonth(sheetName: string) {
    if (tabs.includes(sheetName)) {
      ensureTabInList(sheetName);
      setActiveSheet(sheetName);
      toast.info(`Sheet "${sheetName}" sudah ada — dialihkan ke tab tersebut`);
      return;
    }

    try {
      await createSheet({ sheetName, templateSheet });
      ensureTabInList(sheetName);
      await refetchTabs();
      setActiveSheet(sheetName);
      toast.success(`Sheet "${sheetName}" berhasil dibuat`);
    } catch (createError) {
      const message =
        createError instanceof Error ? createError.message : 'Gagal membuat sheet baru';

      if (/sudah ada|already exists/i.test(message)) {
        ensureTabInList(sheetName);
        await refetchTabs();
        setActiveSheet(sheetName);
        toast.info(`Sheet "${sheetName}" sudah ada — ditambahkan ke daftar bulan`);
        return;
      }

      toast.error(message);
      throw createError;
    }
  }

  return (
    <div className='relative flex min-h-screen flex-col overflow-hidden'>
      <DotPattern className='opacity-40' />

      <Header
        activeSheet={activeSheet}
        isFetching={isFetching}
        writeEnabled={writeEnabled}
        onRefresh={() => refetch()}
      />

      <main className='relative z-10 mx-auto w-full max-w-6xl flex-1 space-y-4 px-4 py-4 pb-28 md:space-y-6 md:px-6 md:py-8 md:pb-8'>
        {activePage === 'import' ? (
          <ImportExpensesPage
            activeSheet={activeSheet}
            tabs={tabs}
            categories={categories}
            existingExpenses={expenses}
            writeEnabled={writeEnabled}
            isSubmitting={isBatchCreating}
            onSheetChange={setActiveSheet}
            onBack={() => setActivePage('dashboard')}
            onSubmit={batchCreateExpenses}
          />
        ) : (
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
              onChange={setActiveSheet}
            />
            <Button
              variant='outline'
              onClick={() => setActivePage('import')}
              className='shrink-0 px-3 md:px-4'
              aria-label='Impor mutasi'>
              <FileUp className='h-4 w-4' />
              <span className='hidden sm:inline'>Impor</span>
            </Button>
            <Button
              variant='outline'
              onClick={openAddMonthDialog}
              disabled={!writeEnabled || isCreatingSheet}
              className='hidden shrink-0 md:inline-flex'>
              <CalendarPlus className='h-4 w-4' />
              {isCreatingSheet ? 'Membuat...' : 'Bulan Baru'}
            </Button>
            <Button
              onClick={openCreateForm}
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
              onValueChange={(value) =>
                setActiveTab(value as 'list' | 'summary')
              }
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
                  onChange={setFilters}
                  categories={categories}
                  showKategoriJajan={showKategoriJajanFilter}
                />
                <ExpenseList
                  expenses={filteredExpenses}
                  dateSort={filters.dateSort}
                  onDateSortChange={(dateSort) =>
                    setFilters((current) => ({ ...current, dateSort }))
                  }
                  writeEnabled={writeEnabled}
                  isDeleting={isDeleting}
                  onEdit={openEditForm}
                  onDelete={openDeleteDialog}
                />
              </TabsContent>

              <TabsContent value='summary' className='mt-0'>
                <SummaryCharts stats={stats} />
              </TabsContent>
            </Tabs>
          </>
        )}
          </>
        )}
      </main>

      {activePage === 'dashboard' && (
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
          setDeleteOpen(open);
          if (!open) setDeletingExpense(null);
        }}
        expense={deletingExpense}
        isDeleting={isDeleting}
        onConfirm={handleConfirmDelete}
      />

      <Toaster richColors position='top-center' />
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <FinanceDashboard />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
