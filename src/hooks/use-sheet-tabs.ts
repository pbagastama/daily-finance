import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  DEFAULT_SHEET_TABS,
  loadStoredSheetTabs,
  mergeSheetTabLists,
  QUERY_KEYS,
  saveStoredSheetTabs,
  sortSheetTabs,
} from '@/lib/constants'
import { createSheetTab, fetchSheetTabs } from '@/services/sheets'

function getInitialTabs(): string[] {
  return mergeSheetTabLists([...DEFAULT_SHEET_TABS], loadStoredSheetTabs())
}

export function useSheetTabs() {
  const queryClient = useQueryClient()

  const query = useQuery({
    queryKey: QUERY_KEYS.sheetTabs,
    queryFn: fetchSheetTabs,
    initialData: getInitialTabs,
    staleTime: 60_000,
  })

  function ensureTabInList(sheetName: string) {
    queryClient.setQueryData<string[]>(QUERY_KEYS.sheetTabs, (old) => {
      const merged = mergeSheetTabLists(old ?? getInitialTabs(), [sheetName])
      saveStoredSheetTabs(merged)
      return merged
    })
  }

  const createMutation = useMutation({
    mutationFn: ({ sheetName, templateSheet }: { sheetName: string; templateSheet?: string }) =>
      createSheetTab(sheetName, templateSheet),
    onSuccess: (_, { sheetName }) => {
      ensureTabInList(sheetName)
    },
  })

  const tabs = sortSheetTabs(query.data ?? getInitialTabs())

  return {
    tabs,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    ensureTabInList,
    createSheet: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
  }
}
