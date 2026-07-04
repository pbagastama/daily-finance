import { useEffect, useMemo, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { ShimmerButton } from '@/components/magic-ui/shimmer-button'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  formatSheetTabName,
  getDefaultMonthYear,
  MONTH_NAMES,
} from '@/lib/constants'

interface CreateSheetDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  existingTabs: string[]
  templateSheet: string
  writeEnabled: boolean
  isSubmitting: boolean
  onConfirm: (sheetName: string) => Promise<void>
}

export function CreateSheetDialog({
  open,
  onOpenChange,
  existingTabs,
  templateSheet,
  writeEnabled,
  isSubmitting,
  onConfirm,
}: CreateSheetDialogProps) {
  const [useCustomName, setUseCustomName] = useState(false)
  const [selectedMonth, setSelectedMonth] = useState(0)
  const [year, setYear] = useState(new Date().getFullYear())
  const [customName, setCustomName] = useState('')

  useEffect(() => {
    if (!open) return

    const defaults = getDefaultMonthYear(existingTabs)
    setSelectedMonth(defaults.month)
    setYear(defaults.year)
    setUseCustomName(false)
    setCustomName('')
  }, [open, existingTabs])

  const sheetName = useMemo(() => {
    if (useCustomName) return customName.trim()
    return formatSheetTabName(selectedMonth, year)
  }, [useCustomName, customName, selectedMonth, year])

  const alreadyExists = sheetName.length > 0 && existingTabs.includes(sheetName)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()

    if (!sheetName) return

    await onConfirm(sheetName)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="fixed bottom-0 top-auto max-h-[92dvh] w-full max-w-none translate-x-[-50%] translate-y-0 overflow-y-auto rounded-b-none rounded-t-2xl p-5 sm:bottom-auto sm:top-[50%] sm:max-w-md sm:translate-y-[-50%] sm:rounded-xl sm:p-6">
        <DialogHeader>
          <DialogTitle>Tambah Bulan Baru</DialogTitle>
          <DialogDescription>
            Tab baru akan dibuat di Google Sheet dengan struktur tabel yang sama.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {useCustomName ? (
            <div className="space-y-2">
              <Label htmlFor="custom-sheet-name">Nama Sheet (kustom)</Label>
              <Input
                id="custom-sheet-name"
                placeholder="Contoh: Juli 2026"
                value={customName}
                onChange={(event) => setCustomName(event.target.value)}
                required
              />
              <button
                type="button"
                className="text-xs text-primary hover:underline"
                onClick={() => setUseCustomName(false)}>
                Pilih dari daftar bulan
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-2">
                <Label>Bulan</Label>
                <Select
                  value={String(selectedMonth)}
                  onValueChange={(value) => setSelectedMonth(Number(value))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MONTH_NAMES.map((month, index) => (
                      <SelectItem key={month} value={String(index)}>
                        {month}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="sheet-year">Tahun</Label>
                <Input
                  id="sheet-year"
                  type="number"
                  min={2020}
                  max={2100}
                  value={year}
                  onChange={(event) => setYear(Number(event.target.value))}
                  required
                />
              </div>

              <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2.5 text-sm">
                <span className="text-muted-foreground">Nama sheet: </span>
                <span className="font-medium">{sheetName}</span>
              </div>

              <button
                type="button"
                className="text-xs text-primary hover:underline"
                onClick={() => {
                  setUseCustomName(true)
                  setCustomName(sheetName)
                }}>
                Gunakan nama kustom
              </button>
            </div>
          )}

          <div className="space-y-2">
            <Label>Disalin dari</Label>
            <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2.5 text-sm text-muted-foreground">
              {templateSheet}
            </div>
            <p className="text-xs text-muted-foreground">
              Header dan format kolom akan sama. Data transaksi tidak ikut disalin.
            </p>
          </div>

          {alreadyExists && (
            <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
              Sheet &quot;{sheetName}&quot; sudah ada — akan ditambahkan ke dropdown dan
              dialihkan ke tab tersebut.
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}>
              Batal
            </Button>
            {writeEnabled ? (
              <ShimmerButton type="submit" disabled={isSubmitting || !sheetName}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Membuat...
                  </>
                ) : alreadyExists ? (
                  'Gunakan Sheet'
                ) : (
                  'Buat Sheet'
                )}
              </ShimmerButton>
            ) : (
              <Button type="submit" disabled>
                Read Only
              </Button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
