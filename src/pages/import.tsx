import { useNavigate } from 'react-router-dom'
import { ImportExpensesPage } from '@/components/expense/import-expenses-page'
import type { BatchCreateResult, Expense, ExpenseInput } from '@/types/expense'

interface ImportPageProps {
  activeSheet: string
  tabs: string[]
  categories: string[]
  existingExpenses: Expense[]
  writeEnabled: boolean
  isSubmitting: boolean
  onSheetChange: (sheet: string) => void
  onSubmit: (items: ExpenseInput[]) => Promise<BatchCreateResult>
}

export function ImportPage({
  activeSheet,
  tabs,
  categories,
  existingExpenses,
  writeEnabled,
  isSubmitting,
  onSheetChange,
  onSubmit,
}: ImportPageProps) {
  const navigate = useNavigate()

  return (
    <ImportExpensesPage
      activeSheet={activeSheet}
      tabs={tabs}
      categories={categories}
      existingExpenses={existingExpenses}
      writeEnabled={writeEnabled}
      isSubmitting={isSubmitting}
      onSheetChange={onSheetChange}
      onBack={() => navigate('/')}
      onSubmit={onSubmit}
    />
  )
}
