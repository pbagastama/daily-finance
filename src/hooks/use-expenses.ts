import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { QUERY_KEYS, REFETCH_INTERVAL } from '@/lib/constants'
import { computeStats, fetchExpenses, isWriteEnabled, mutateExpense } from '@/services/sheets'
import type { ExpenseInput } from '@/types/expense'

export function useExpenses(sheet: string) {
  const queryClient = useQueryClient()

  const query = useQuery({
    queryKey: QUERY_KEYS.expenses(sheet),
    queryFn: () => fetchExpenses(sheet),
    refetchInterval: REFETCH_INTERVAL,
    staleTime: 10_000,
  })

  const createMutation = useMutation({
    mutationFn: (data: ExpenseInput) =>
      mutateExpense({ action: 'create', sheet, data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.expenses(sheet) })
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ rowIndex, data }: { rowIndex: number; data: ExpenseInput }) =>
      mutateExpense({ action: 'update', sheet, rowIndex, data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.expenses(sheet) })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (rowIndex: number) =>
      mutateExpense({ action: 'delete', sheet, rowIndex }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.expenses(sheet) })
    },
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
    updateExpense: updateMutation.mutateAsync,
    deleteExpense: deleteMutation.mutateAsync,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  }
}
