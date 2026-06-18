import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownAZ,
  ArrowUpAZ,
  ChevronDown,
  Pencil,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCurrency, formatDisplayDate } from '@/lib/utils';
import type { DateSortOrder } from '@/components/expense/expense-filters';
import type { Expense } from '@/types/expense';

const PAGE_SIZE = 12;

interface ExpenseListProps {
  expenses: Expense[];
  dateSort: DateSortOrder;
  onDateSortChange: (sort: DateSortOrder) => void;
  writeEnabled: boolean;
  isDeleting: boolean;
  onEdit: (expense: Expense) => void;
  onDelete: (expense: Expense) => void;
}

function ExpenseItem({
  expense,
  writeEnabled,
  isDeleting,
  onEdit,
  onDelete,
}: {
  expense: Expense;
  writeEnabled: boolean;
  isDeleting: boolean;
  onEdit: (expense: Expense) => void;
  onDelete: (expense: Expense) => void;
}) {
  return (
    <article className='px-4 py-3 transition-colors active:bg-muted/40 md:px-6 md:py-4 md:hover:bg-muted/30'>
      <div className='flex items-start justify-between gap-3'>
        <div className='min-w-0 flex-1'>
          <p className='truncate font-medium leading-snug'>
            {expense.keterangan}
          </p>
          <p className='mt-0.5 text-[11px] text-muted-foreground md:text-sm'>
            {formatDisplayDate(expense.tanggal)}
          </p>
        </div>
        <p className='shrink-0 text-right text-sm font-semibold text-primary md:text-lg'>
          {formatCurrency(expense.nominal)}
        </p>
      </div>

      <div className='mt-2 flex items-center justify-between gap-2'>
        <div className='flex min-w-0 flex-wrap gap-1.5'>
          <Badge
            variant='secondary'
            className='max-w-28 truncate px-2 py-0 text-[10px] md:text-xs'>
            {expense.platform}
          </Badge>
          {expense.kategoriJajan && (
            <Badge
              variant='outline'
              className='max-w-28 truncate px-2 py-0 text-[10px] md:text-xs'>
              {expense.kategoriJajan}
            </Badge>
          )}
          <Badge className='max-w-36 truncate px-2 py-0 text-[10px] md:text-xs'>
            {expense.kategori}
          </Badge>
        </div>

        {writeEnabled && (
          <div className='flex shrink-0 gap-0.5'>
            <Button
              variant='ghost'
              size='icon'
              className='h-8 w-8'
              onClick={() => onEdit(expense)}
              aria-label='Edit'>
              <Pencil className='h-3.5 w-3.5' />
            </Button>
            <Button
              variant='ghost'
              size='icon'
              className='h-8 w-8'
              onClick={() => onDelete(expense)}
              disabled={isDeleting}
              aria-label='Hapus'>
              <Trash2 className='h-3.5 w-3.5 text-destructive' />
            </Button>
          </div>
        )}
      </div>
    </article>
  );
}

export function ExpenseList({
  expenses,
  dateSort,
  onDateSortChange,
  writeEnabled,
  isDeleting,
  onEdit,
  onDelete,
}: ExpenseListProps) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const sortKey = useMemo(
    () => `${dateSort}-${expenses.length}`,
    [dateSort, expenses.length]
  );

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [expenses, sortKey]);

  if (expenses.length === 0) {
    return (
      <Card>
        <CardContent className='py-10 text-center md:py-12'>
          <p className='text-sm text-muted-foreground'>
            Tidak ada pengeluaran yang cocok dengan filter.
          </p>
        </CardContent>
      </Card>
    );
  }

  const visibleExpenses = expenses.slice(0, visibleCount);
  const hasMore = visibleCount < expenses.length;
  const remaining = expenses.length - visibleCount;

  return (
    <Card className='overflow-hidden'>
      <CardHeader className='border-b border-border/50 px-4 py-3 md:px-6 md:py-4'>
        <div className='flex items-center justify-between gap-2'>
          <CardTitle className='text-base md:text-lg'>
            Daftar Pengeluaran
          </CardTitle>
          <div className='flex items-center gap-1.5'>
            <Button
              type='button'
              variant='outline'
              size='sm'
              className='h-8 gap-1.5 px-2.5 text-xs md:hidden'
              onClick={() =>
                onDateSortChange(dateSort === 'desc' ? 'asc' : 'desc')
              }>
              {dateSort === 'desc' ? (
                <>
                  <ArrowDownAZ className='h-3.5 w-3.5' />
                  Terbaru
                </>
              ) : (
                <>
                  <ArrowUpAZ className='h-3.5 w-3.5' />
                  Terlama
                </>
              )}
            </Button>
            <span className='shrink-0 text-xs text-muted-foreground'>
              {visibleExpenses.length} / {expenses.length}
            </span>
          </div>
        </div>
      </CardHeader>
      <CardContent className='p-0'>
        <div className='divide-y divide-border/60'>
          {visibleExpenses.map((expense) => (
            <ExpenseItem
              key={expense.id}
              expense={expense}
              writeEnabled={writeEnabled}
              isDeleting={isDeleting}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>

        {hasMore && (
          <div className='border-t border-border/60 px-4 py-3 md:px-6'>
            <Button
              variant='outline'
              className='w-full'
              onClick={() => setVisibleCount((current) => current + PAGE_SIZE)}>
              <ChevronDown className='h-4 w-4' />
              Muat {Math.min(remaining, PAGE_SIZE)} lagi
              <span className='text-muted-foreground'>
                ({remaining} tersisa)
              </span>
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
