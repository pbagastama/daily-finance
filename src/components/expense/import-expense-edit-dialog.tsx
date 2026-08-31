import { useState } from 'react'
import { toast } from 'sonner'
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
import type { ImportedExpenseDraft } from '@/lib/import/types'
import type { ExpenseInput } from '@/types/expense'

interface ImportExpenseEditDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  draft: ImportedExpenseDraft
  activeSheet: string
  categories: string[]
  onSave: (id: string, data: ExpenseInput) => void
}

export function ImportExpenseEditDialog({
  open,
  onOpenChange,
  draft,
  activeSheet,
  categories,
  onSave,
}: ImportExpenseEditDialogProps) {
  const [form, setForm] = useState<ExpenseInput>(() => ({
    tanggal: draft.tanggal,
    platform: draft.platform,
    kategori: draft.kategori,
    keterangan: draft.keterangan,
    kategoriJajan: draft.kategoriJajan,
    nominal: draft.nominal,
  }))
  const showKategoriJajan =
    sheetHasKategoriJajan(activeSheet) && form.kategori === 'Makan & Jajan'

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!form.keterangan.trim()) {
      toast.error('Keterangan wajib diisi')
      return
    }
    if (form.nominal <= 0) {
      toast.error('Nominal harus lebih dari 0')
      return
    }

    onSave(draft.id, {
      ...form,
      keterangan: form.keterangan.trim(),
      kategoriJajan:
        form.kategori === 'Makan & Jajan' ? form.kategoriJajan : undefined,
    })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='fixed bottom-0 top-auto max-h-[92dvh] w-full max-w-none translate-x-[-50%] translate-y-0 overflow-y-auto rounded-b-none rounded-t-2xl p-5 sm:bottom-auto sm:top-[50%] sm:max-w-md sm:translate-y-[-50%] sm:rounded-xl sm:p-6'>
        <DialogHeader>
          <DialogTitle>Edit Hasil Impor</DialogTitle>
          <DialogDescription>
            Perubahan disimpan sebagai draft dan belum dikirim ke Google Sheets.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className='space-y-4'>
            <div className='space-y-2'>
              <Label>Tanggal</Label>
              <GlassDatePicker
                value={form.tanggal}
                onChange={(tanggal) => setForm((current) => ({ ...current, tanggal }))}
              />
            </div>

            <div className='grid gap-4 sm:grid-cols-2'>
              <div className='space-y-2'>
                <Label>Platform</Label>
                <Select
                  value={form.platform}
                  onValueChange={(platform) =>
                    setForm((current) => ({ ...current, platform }))
                  }>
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

              <div className='space-y-2'>
                <Label>Kategori</Label>
                <Select
                  value={form.kategori}
                  onValueChange={(kategori) =>
                    setForm(
                      (current) => ({
                          ...current,
                          kategori,
                          kategoriJajan:
                            kategori === 'Makan & Jajan' ? current.kategoriJajan : undefined,
                        }),
                    )
                  }>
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

            <div className='space-y-2'>
              <Label htmlFor='import-description'>Keterangan</Label>
              <Input
                id='import-description'
                value={form.keterangan}
                onChange={(event) =>
                  setForm((current) => ({ ...current, keterangan: event.target.value }))
                }
              />
            </div>

            {showKategoriJajan && (
              <div className='space-y-2'>
                <Label>Kategori Jajan</Label>
                <Select
                  value={form.kategoriJajan}
                  onValueChange={(kategoriJajan) =>
                    setForm((current) => ({ ...current, kategoriJajan }))
                  }>
                  <SelectTrigger>
                    <SelectValue placeholder='Pilih lokasi jajan (opsional)' />
                  </SelectTrigger>
                  <SelectContent>
                    {KATEGORI_JAJAN.map((kategori) => (
                      <SelectItem key={kategori} value={kategori}>
                        {kategori}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className='space-y-2'>
              <Label htmlFor='import-amount'>Nominal (Rp)</Label>
              <Input
                id='import-amount'
                type='number'
                min={1}
                value={form.nominal || ''}
                onChange={(event) =>
                  setForm((current) => ({ ...current, nominal: Number(event.target.value) }))
                }
              />
            </div>

            <div className='flex justify-end gap-2 pt-2'>
              <Button type='button' variant='outline' onClick={() => onOpenChange(false)}>
                Batal
              </Button>
              <Button type='submit'>Simpan Draft</Button>
            </div>
          </form>
      </DialogContent>
    </Dialog>
  )
}
