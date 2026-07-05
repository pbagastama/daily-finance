import { useEffect, useRef, useState } from 'react'
import { Loader2, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { ShimmerButton } from '@/components/magic-ui/shimmer-button'
import { GlassDatePicker } from '@/components/magic-ui/glass-date-picker'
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
import { KATEGORI_JAJAN, PLATFORMS, sheetHasKategoriJajan } from '@/lib/constants'
import type { Expense, ExpenseInput } from '@/types/expense'

interface ExpenseFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  expense?: Expense | null
  activeSheet: string
  categories: string[]
  addCategory: (name: string) => string | null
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
  categories,
  addCategory,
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
  const [showAddCategory, setShowAddCategory] = useState(false)
  const [newCategory, setNewCategory] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const isSubmittingRef = useRef(false)

  const showKategoriJajanField = supportsKategoriJajan && form.kategori === 'Makan & Jajan'

  useEffect(() => {
    if (!open) {
      setShowAddCategory(false)
      setNewCategory('')
    }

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

  function handleAddCategory() {
    const trimmed = newCategory.trim()
    if (!trimmed) {
      toast.error('Nama kategori wajib diisi')
      return
    }

    const added = addCategory(trimmed)
    if (!added) {
      toast.error('Kategori sudah ada')
      return
    }

    setForm((current) => ({
      ...current,
      kategori: added,
      kategoriJajan: added === 'Makan & Jajan' ? current.kategoriJajan : undefined,
    }))
    setNewCategory('')
    setShowAddCategory(false)
    toast.success(`Kategori "${added}" ditambahkan`)
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()

    if (isSubmittingRef.current || isSubmitting || isSaving) return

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

    isSubmittingRef.current = true
    setIsSaving(true)

    try {
      await onSubmit(form)
      onOpenChange(false)
    } finally {
      isSubmittingRef.current = false
      setIsSaving(false)
    }
  }

  const isBusy = isSubmitting || isSaving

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
            <GlassDatePicker
              id="tanggal"
              value={form.tanggal}
              onChange={(tanggal) => setForm((current) => ({ ...current, tanggal }))}
            />
            <input type="hidden" name="tanggal" value={toInputValue(form.tanggal)} required />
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
                  {categories.map((kategori) => (
                    <SelectItem key={kategori} value={kategori}>
                      {kategori}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {showAddCategory ? (
            <div className="space-y-2">
              <Label htmlFor="new-category">Tambah Kategori Baru</Label>
              <Input
                id="new-category"
                placeholder="Nama kategori baru"
                value={newCategory}
                onChange={(event) => setNewCategory(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    handleAddCategory()
                  }
                }}
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowAddCategory(false)
                    setNewCategory('')
                  }}>
                  Batal
                </Button>
                <Button type="button" onClick={handleAddCategory}>
                  Tambah
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="flex items-center gap-1 text-xs text-primary hover:underline"
              onClick={() => setShowAddCategory(true)}>
              <Plus className="h-3 w-3" />
              Tambah kategori baru
            </button>
          )}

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
              <ShimmerButton type="submit" disabled={isBusy}>
                {isBusy ? (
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
