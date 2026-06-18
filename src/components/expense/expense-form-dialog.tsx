import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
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
import { CATEGORIES, KATEGORI_JAJAN, PLATFORMS, sheetHasKategoriJajan, type SheetTab } from '@/lib/constants'
import type { Expense, ExpenseInput } from '@/types/expense'

interface ExpenseFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  expense?: Expense | null
  activeSheet: Exclude<SheetTab, 'Summary'>
  writeEnabled: boolean
  isSubmitting: boolean
  onSubmit: (data: ExpenseInput) => Promise<void>
}

function toInputValue(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function ExpenseFormDialog({
  open,
  onOpenChange,
  expense,
  activeSheet,
  writeEnabled,
  isSubmitting,
  onSubmit,
}: ExpenseFormDialogProps) {
  const supportsKategoriJajan = sheetHasKategoriJajan(activeSheet)

  const [form, setForm] = useState<ExpenseInput>({
    tanggal: new Date(),
    platform: 'Gopay',
    kategori: 'Makan & Jajan',
    keterangan: '',
    nominal: 0,
  })

  const showKategoriJajanField = supportsKategoriJajan && form.kategori === 'Makan & Jajan'

  useEffect(() => {
    if (expense) {
      setForm({
        tanggal: expense.tanggal,
        platform: expense.platform,
        kategori: expense.kategori,
        keterangan: expense.keterangan,
        kategoriJajan: expense.kategoriJajan,
        nominal: expense.nominal,
      })
    } else {
      setForm({
        tanggal: new Date(),
        platform: 'Gopay',
        kategori: 'Makan & Jajan',
        keterangan: '',
        kategoriJajan: undefined,
        nominal: 0,
      })
    }
  }, [expense, open])

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()

    if (!writeEnabled) {
      toast.error('Mode baca saja. Deploy Apps Script untuk menambah data.')
      return
    }

    if (!form.keterangan.trim()) {
      toast.error('Keterangan wajib diisi')
      return
    }

    if (!form.nominal || form.nominal <= 0) {
      toast.error('Nominal harus lebih dari 0')
      return
    }

    await onSubmit(form)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="fixed bottom-0 top-auto max-h-[92dvh] w-full max-w-none translate-x-[-50%] translate-y-0 overflow-y-auto rounded-b-none rounded-t-2xl p-5 sm:bottom-auto sm:top-[50%] sm:max-w-md sm:translate-y-[-50%] sm:rounded-xl sm:p-6">
        <DialogHeader>
          <DialogTitle>{expense ? 'Edit Pengeluaran' : 'Tambah Pengeluaran'}</DialogTitle>
          <DialogDescription>
            Data akan tersinkron ke Google Sheet setelah disimpan.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="tanggal">Tanggal</Label>
            <Input
              id="tanggal"
              type="date"
              value={toInputValue(form.tanggal)}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  tanggal: new Date(`${event.target.value}T12:00:00`),
                }))
              }
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Platform</Label>
              <Select
                value={form.platform}
                onValueChange={(platform) => setForm((current) => ({ ...current, platform }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PLATFORMS.map((platform) => (
                    <SelectItem key={platform} value={platform}>
                      {platform}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Kategori</Label>
              <Select
                value={form.kategori}
                onValueChange={(kategori) =>
                  setForm((current) => ({
                    ...current,
                    kategori,
                    kategoriJajan: kategori === 'Makan & Jajan' ? current.kategoriJajan : undefined,
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((kategori) => (
                    <SelectItem key={kategori} value={kategori}>
                      {kategori}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="keterangan">Keterangan</Label>
            <Input
              id="keterangan"
              placeholder="Contoh: Kopi Tuku"
              value={form.keterangan}
              onChange={(event) =>
                setForm((current) => ({ ...current, keterangan: event.target.value }))
              }
              required
            />
          </div>

          {showKategoriJajanField && (
            <div className="space-y-2">
              <Label>Kategori Jajan</Label>
              <Select
                value={form.kategoriJajan}
                onValueChange={(kategoriJajan) =>
                  setForm((current) => ({
                    ...current,
                    kategoriJajan,
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih lokasi jajan (opsional)" />
                </SelectTrigger>
                <SelectContent>
                  {KATEGORI_JAJAN.map((kategoriJajan) => (
                    <SelectItem key={kategoriJajan} value={kategoriJajan}>
                      {kategoriJajan}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="nominal">Nominal (Rp)</Label>
            <Input
              id="nominal"
              type="number"
              min={1}
              placeholder="81000"
              value={form.nominal || ''}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  nominal: Number(event.target.value),
                }))
              }
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            {writeEnabled ? (
              <ShimmerButton type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menyimpan...
                  </>
                ) : expense ? (
                  'Update'
                ) : (
                  'Simpan'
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
