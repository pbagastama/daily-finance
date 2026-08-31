import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import { QUERY_KEYS, REFETCH_INTERVAL } from '@/lib/constants'
import {
  batchCreateExpenses,
  computeStats,
  fetchExpenses,
  isWriteEnabled,
  mutateExpense,
} from '@/services/sheets'
import type { BatchCreateResult } from '@/types/expense'
import type { Expense, ExpenseInput } from '@/types/expense'

function runSingleFlight<T>(ref: { current: Promise<T> | null }, task: () => Promise<T>): Promise<T> {
  if (ref.current) {
    return ref.current
  }

  const promise = task().finally(() => {
    ref.current = null
  })

  ref.current = promise
  return promise
}

export function useExpenses(sheet: string) {
  const queryClient = useQueryClient()
  const createInFlightRef = useRef<Promise<Expense> | null>(null)
  const batchCreateInFlightRef = useRef<Promise<BatchCreateResult> | null>(null)
  const deleteInFlightRef = useRef<Promise<{ rowIndex: number }> | null>(null)

  const query = useQuery({
    queryKey: QUERY_KEYS.expenses(sheet),
    queryFn: () => fetchExpenses(sheet),
    refetchInterval: REFETCH_INTERVAL,
    staleTime: 10_000,
  })

  async function refreshExpenses() {
    await queryClient.refetchQueries({ queryKey: QUERY_KEYS.expenses(sheet) })
  }

  const createMutation = useMutation({
    mutationFn: (data: ExpenseInput) =>
      runSingleFlight(createInFlightRef, () =>
        mutateExpense({
          action: 'create',
          sheet,
          data,
          requestId: crypto.randomUUID(),
        }) as Promise<Expense>,
      ),
    retry: false,
    onSuccess: refreshExpenses,
  })

  const updateMutation = useMutation({
    mutationFn: ({ rowIndex, data }: { rowIndex: number; data: ExpenseInput }) =>
      mutateExpense({
        action: 'update',
        sheet,
        rowIndex,
        data,
        requestId: crypto.randomUUID(),
      }),
    retry: false,
    onSuccess: refreshExpenses,
  })

  const batchCreateMutation = useMutation({
    mutationFn: (items: ExpenseInput[]) =>
      runSingleFlight(batchCreateInFlightRef, () => batchCreateExpenses(sheet, items)),
    retry: false,
    onSuccess: refreshExpenses,
  })

  const deleteMutation = useMutation({
    mutationFn: (rowIndex: number) =>
      runSingleFlight(deleteInFlightRef, () =>
        mutateExpense({
          action: 'delete',
          sheet,
          rowIndex,
          requestId: crypto.randomUUID(),
        }) as Promise<{ rowIndex: number }>,
      ),
    retry: false,
    onSuccess: refreshExpenses,
  })

  const stats = computeStats(query.data ?? [])

  return {
    expenses: query.data ?? [],
    stats,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    writeEnabled: isWriteEnabled(),
    createExpense: createMutation.mutateAsync,
    batchCreateExpenses: batchCreateMutation.mutateAsync,
    updateExpense: updateMutation.mutateAsync,
    deleteExpense: deleteMutation.mutateAsync,
    isCreating: createMutation.isPending,
    isBatchCreating: batchCreateMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  }
}
