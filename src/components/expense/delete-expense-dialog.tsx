import { Loader2, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatCurrency, formatDisplayDate } from '@/lib/utils'
import type { Expense } from '@/types/expense'

interface DeleteExpenseDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  expense: Expense | null
  isDeleting: boolean
  onConfirm: () => Promise<void>
}

export function DeleteExpenseDialog({
  open,
  onOpenChange,
  expense,
  isDeleting,
  onConfirm,
}: DeleteExpenseDialogProps) {
  async function handleConfirm(event: React.FormEvent) {
    event.preventDefault()
    await onConfirm()
    onOpenChange(false)
  }

  if (!expense) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="fixed bottom-0 top-auto max-h-[92dvh] w-full max-w-none translate-x-[-50%] translate-y-0 overflow-y-auto rounded-b-none rounded-t-2xl p-5 sm:bottom-auto sm:top-[50%] sm:max-w-md sm:translate-y-[-50%] sm:rounded-xl sm:p-6">
        <DialogHeader>
          <DialogTitle>Hapus Pengeluaran</DialogTitle>
          <DialogDescription>
            Tindakan ini tidak dapat dibatalkan. Data akan dihapus dari Google Sheet.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleConfirm} className="space-y-4">
          <div className="space-y-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-3">
            <p className="font-medium">{expense.keterangan}</p>
            <p className="text-sm text-muted-foreground">{formatDisplayDate(expense.tanggal)}</p>
            <p className="text-sm font-semibold text-destructive">
              {formatCurrency(expense.nominal)}
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isDeleting}>
              Batal
            </Button>
            <Button type="submit" variant="destructive" disabled={isDeleting}>
              {isDeleting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menghapus...
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" />
                  Hapus
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
