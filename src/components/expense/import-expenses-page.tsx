import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  FileText,
  Link2,
  Loader2,
  Pencil,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { ImportExpenseEditDialog } from '@/components/expense/import-expense-edit-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { PLATFORMS } from '@/lib/constants'
import {
  detectPlatformFromFileName,
  detectPlatformFromFiles,
} from '@/lib/import/detect-platform'
import { extractStatementFile } from '@/lib/import/file-extractor'
import { parseDriveUrl } from '@/lib/import/drive-url'
import {
  clearImportDraft,
  loadImportDraft,
  saveImportDraft,
} from '@/lib/import/storage'
import { expenseDraftKey, parseStatementText } from '@/lib/import/statement-parser'
import type {
  ImportedExpenseDraft,
  ImportProgress,
  StatementPlatform,
} from '@/lib/import/types'
import { formatCurrency, formatDisplayDate, toLocalDateKey } from '@/lib/utils'
import { fetchDriveFiles } from '@/services/sheets'
import type { BatchCreateResult, Expense, ExpenseInput } from '@/types/expense'

const MAX_FILES = 20
const MAX_FILE_SIZE = 15 * 1024 * 1024

interface ImportExpensesPageProps {
  activeSheet: string
  tabs: string[]
  categories: string[]
  existingExpenses: Expense[]
  writeEnabled: boolean
  isSubmitting: boolean
  onSheetChange: (sheet: string) => void
  onBack: () => void
  onSubmit: (items: ExpenseInput[]) => Promise<BatchCreateResult>
}

function sheetKey(item: Pick<ExpenseInput, 'tanggal' | 'platform' | 'keterangan' | 'nominal'>): string {
  return [
    toLocalDateKey(item.tanggal),
    item.platform.trim().toLowerCase(),
    item.keterangan.trim().toLowerCase().replace(/\s+/g, ' '),
    item.nominal,
  ].join('|')
}

function isSupportedFile(file: File): boolean {
  const extension = file.name.split('.').pop()?.toLowerCase()
  return (
    file.type === 'application/pdf' ||
    file.type.startsWith('image/') ||
    ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'heic', 'heif'].includes(extension ?? '')
  )
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.ceil(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function ImportExpensesPage({
  activeSheet,
  tabs,
  categories,
  existingExpenses,
  writeEnabled,
  isSubmitting,
  onSheetChange,
  onBack,
  onSubmit,
}: ImportExpensesPageProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const initialDraft = useRef(loadImportDraft()).current
  const restoredSheetRef = useRef(false)
  const [platform, setPlatform] = useState<StatementPlatform>(initialDraft?.platform ?? 'BCA')
  const [driveUrl, setDriveUrl] = useState(initialDraft?.driveUrl ?? '')
  const [files, setFiles] = useState<File[]>([])
  const [drafts, setDrafts] = useState<ImportedExpenseDraft[]>(initialDraft?.drafts ?? [])
  const [progress, setProgress] = useState<ImportProgress | null>(null)
  const [fileErrors, setFileErrors] = useState<string[]>(initialDraft?.fileErrors ?? [])
  const [editingDraft, setEditingDraft] = useState<ImportedExpenseDraft | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isFetchingDrive, setIsFetchingDrive] = useState(false)

  useEffect(() => {
    if (!restoredSheetRef.current && initialDraft?.sheet && tabs.length > 0) {
      restoredSheetRef.current = true
      if (tabs.includes(initialDraft.sheet) && initialDraft.sheet !== activeSheet) {
        onSheetChange(initialDraft.sheet)
        return
      }
    }

    if (!restoredSheetRef.current && initialDraft?.sheet && tabs.length === 0) {
      return
    }

    restoredSheetRef.current = true
    saveImportDraft({
      platform,
      sheet: activeSheet,
      driveUrl,
      fileErrors,
      drafts,
    })
  }, [platform, activeSheet, driveUrl, fileErrors, drafts, initialDraft, onSheetChange, tabs])

  const existingKeys = useMemo(
    () => new Set(existingExpenses.map(sheetKey)),
    [existingExpenses],
  )
  const duplicateIds = useMemo(
    () => new Set(drafts.filter((draft) => existingKeys.has(sheetKey(draft))).map((draft) => draft.id)),
    [drafts, existingKeys],
  )
  const selectedDrafts = drafts.filter(
    (draft) => draft.included && !duplicateIds.has(draft.id),
  )

  function addFiles(incoming: File[]) {
    const valid: File[] = []
    for (const file of incoming) {
      if (!isSupportedFile(file)) {
        toast.error(`${file.name}: format file tidak didukung`)
        continue
      }
      if (file.size > MAX_FILE_SIZE) {
        toast.error(`${file.name}: ukuran maksimal 15 MB`)
        continue
      }
      valid.push(file)
    }

    setFiles((current) => {
      const unique = new Map(
        current.map((file) => [`${file.name}-${file.size}-${file.lastModified}`, file]),
      )
      valid.forEach((file) => {
        unique.set(`${file.name}-${file.size}-${file.lastModified}`, file)
      })
      const next = [...unique.values()].slice(0, MAX_FILES)
      if (unique.size > MAX_FILES) toast.error(`Maksimal ${MAX_FILES} file per proses`)
      const detected = detectPlatformFromFiles(next)
      if (detected && drafts.length === 0) {
        queueMicrotask(() => setPlatform(detected))
      }
      return next
    })
  }

  function handlePlatformChange(value: string) {
    setPlatform(value as StatementPlatform)
    if (drafts.length > 0) {
      setDrafts([])
      setFileErrors([])
      toast.info('Hasil sebelumnya dibersihkan karena platform berubah')
    }
  }

  async function handleFetchDrive() {
    if (!parseDriveUrl(driveUrl)) {
      toast.error('Masukkan link folder atau file Google Drive yang valid')
      return
    }
    if (!writeEnabled) {
      toast.error('Ambil dari Drive membutuhkan Apps Script yang sudah di-deploy')
      return
    }

    setIsFetchingDrive(true)
    setProgress({
      fileIndex: 0,
      fileCount: 1,
      fileName: 'Google Drive',
      progress: 0.2,
      status: 'Mengambil file dari Google Drive',
    })

    try {
      const driveFiles = await fetchDriveFiles(driveUrl)
      addFiles(driveFiles)
      toast.success(`${driveFiles.length} file berhasil diambil dari Google Drive`)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal mengambil file Google Drive'
      toast.error(
        /unknown action/i.test(message)
          ? 'Apps Script belum mendukung Google Drive. Deploy ulang Code.gs terbaru dan izinkan akses Drive.'
          : message,
      )
    } finally {
      setIsFetchingDrive(false)
      setProgress(null)
    }
  }

  async function handleParse() {
    if (files.length === 0) {
      toast.error('Pilih minimal satu file mutasi')
      return
    }

    setFileErrors([])
    const parsedDrafts: ImportedExpenseDraft[] = []
    const errors: string[] = []

    for (let fileIndex = 0; fileIndex < files.length; fileIndex++) {
      const file = files[fileIndex]
      setProgress({
        fileIndex,
        fileCount: files.length,
        fileName: file.name,
        progress: 0,
        status: 'Menyiapkan file',
      })

      try {
        const extracted = await extractStatementFile(file, (fileProgress, status) => {
          setProgress({
            fileIndex,
            fileCount: files.length,
            fileName: file.name,
            progress: fileProgress,
            status,
          })
        })
        const filePlatform = detectPlatformFromFileName(file.name) ?? platform
        const parsed = parseStatementText(extracted.text, filePlatform, file.name).map((draft) => ({
          ...draft,
          platform: filePlatform,
          confidence:
            extracted.method === 'ocr' ? Math.min(draft.confidence, 0.78) : draft.confidence,
        }))

        if (parsed.length === 0) {
          errors.push(`${file.name}: tidak menemukan transaksi pengeluaran`)
        } else {
          parsedDrafts.push(...parsed)
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Gagal membaca file'
        errors.push(`${file.name}: ${message}`)
      }
    }

    const unique = new Map<string, ImportedExpenseDraft>()
    for (const draft of parsedDrafts) {
      const key = expenseDraftKey(draft)
      if (!unique.has(key)) {
        unique.set(key, {
          ...draft,
          included: !existingKeys.has(sheetKey(draft)),
        })
      }
    }

    const result = [...unique.values()].sort(
      (a, b) => b.tanggal.getTime() - a.tanggal.getTime(),
    )
    setDrafts(result)
    setFileErrors(errors)
    setProgress(null)

    if (result.length === 0) {
      toast.error('Tidak ada pengeluaran yang berhasil dibaca')
    } else {
      toast.success(`${result.length} pengeluaran berhasil dibaca`)
    }
  }

  function updateDraft(id: string, data: ExpenseInput) {
    setDrafts((current) =>
      current.map((draft) => (draft.id === id ? { ...draft, ...data } : draft)),
    )
  }

  async function handleSubmit() {
    if (!writeEnabled) {
      toast.error('Mode baca saja. Deploy Apps Script untuk mengimpor data.')
      return
    }
    if (selectedDrafts.length === 0) {
      toast.error('Pilih minimal satu pengeluaran')
      return
    }

    try {
      const result = await onSubmit(
        selectedDrafts.map(({ tanggal, platform: itemPlatform, kategori, keterangan, kategoriJajan, nominal }) => ({
          tanggal,
          platform: itemPlatform,
          kategori,
          keterangan,
          kategoriJajan,
          nominal,
        })),
      )
      const skippedText = result.skipped > 0 ? `, ${result.skipped} duplikat dilewati` : ''
      toast.success(`${result.created.length} pengeluaran berhasil diimpor${skippedText}`)
      clearImportDraft()
      setDrafts([])
      setFiles([])
      setDriveUrl('')
      setFileErrors([])
      onBack()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal mengimpor data'
      toast.error(
        /unknown action/i.test(message)
          ? 'Apps Script belum mendukung impor. Deploy ulang file Code.gs terbaru.'
          : message,
      )
    }
  }

  const overallProgress = progress
    ? ((progress.fileIndex + progress.progress) / progress.fileCount) * 100
    : 0
  const isBusy = Boolean(progress) || isFetchingDrive

  function clearLocalDraft() {
    clearImportDraft()
    setDrafts([])
    setFileErrors([])
    toast.success('Draft impor di perangkat ini dihapus')
  }

  return (
    <>
      <div className='space-y-4 md:space-y-6'>
        <div className='flex items-start gap-3'>
          <Button
            type='button'
            variant='outline'
            size='icon'
            className='mt-0.5 h-9 w-9 shrink-0'
            onClick={onBack}
            aria-label='Kembali ke halaman utama'>
            <ArrowLeft className='h-4 w-4' />
          </Button>
          <div>
            <h2 className='text-xl font-bold tracking-tight md:text-2xl'>Impor Mutasi</h2>
            <p className='mt-1 text-xs text-muted-foreground md:text-sm'>
              Unggah file atau tempel link Google Drive. Hasil review tersimpan di perangkat ini
              sampai diimpor.
            </p>
          </div>
        </div>

        {!writeEnabled && (
          <div className='glass-alert-warning px-3 py-2.5 text-xs text-amber-700 md:px-4 md:py-3 md:text-sm dark:text-amber-300'>
            Mode baca saja. File tetap bisa dibaca, tetapi impor ke Google Sheets membutuhkan Apps
            Script.
          </div>
        )}

        <Card>
          <CardHeader className='border-b border-border/50 px-4 py-4 md:px-6'>
            <CardTitle className='text-base md:text-lg'>1. Pilih File Mutasi</CardTitle>
            <CardDescription>
              File diproses di browser. BCA bisa lebih dari satu file, termasuk lewat folder
              Google Drive.
            </CardDescription>
          </CardHeader>
          <CardContent className='space-y-4 p-4 md:p-6'>
            <div className='grid gap-4 sm:grid-cols-2'>
              <div className='space-y-2'>
                <label className='text-sm font-medium'>Platform</label>
                <Select value={platform} onValueChange={handlePlatformChange} disabled={isBusy}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PLATFORMS.map((item) => (
                      <SelectItem key={item} value={item}>
                        {item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className='text-[11px] text-muted-foreground'>
                  Nama file seperti Mutasi-BCA_... akan terdeteksi otomatis.
                </p>
              </div>
              <div className='space-y-2'>
                <label className='text-sm font-medium'>Simpan ke Sheet</label>
                <Select value={activeSheet} onValueChange={onSheetChange} disabled={isBusy}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {tabs.map((tab) => (
                      <SelectItem key={tab} value={tab}>
                        {tab}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <button
              type='button'
              className={`flex w-full flex-col items-center justify-center rounded-xl border border-dashed px-4 py-8 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                isDragging
                  ? 'border-primary bg-primary/10'
                  : 'border-border bg-muted/20 hover:bg-muted/40'
              }`}
              onClick={() => inputRef.current?.click()}
              onDragEnter={(event) => {
                event.preventDefault()
                if (!isBusy) setIsDragging(true)
              }}
              onDragOver={(event) => event.preventDefault()}
              onDragLeave={(event) => {
                event.preventDefault()
                setIsDragging(false)
              }}
              onDrop={(event) => {
                event.preventDefault()
                setIsDragging(false)
                if (!isBusy) addFiles(Array.from(event.dataTransfer.files))
              }}
              disabled={isBusy}>
              <span className='mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary'>
                <Upload className='h-5 w-5' />
              </span>
              <span className='text-sm font-medium'>
                {isDragging ? 'Lepaskan file di sini' : 'Pilih PDF atau gambar mutasi'}
              </span>
              <span className='mt-1 text-xs text-muted-foreground'>
                Bisa memilih hingga {MAX_FILES} file, maksimal 15 MB per file
              </span>
            </button>
            <input
              ref={inputRef}
              type='file'
              accept='application/pdf,image/*,.heic,.heif'
              multiple
              className='hidden'
              onChange={(event) => {
                addFiles(Array.from(event.target.files ?? []))
                event.target.value = ''
              }}
            />

            <div className='flex items-center gap-3 py-1'>
              <div className='h-px flex-1 bg-neutral-300 dark:bg-neutral-500' />
              <span className='shrink-0 text-[11px] font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-300'>
                atau
              </span>
              <div className='h-px flex-1 bg-neutral-300 dark:bg-neutral-500' />
            </div>

            <div className='space-y-2'>
              <label htmlFor='drive-url' className='text-sm font-medium'>
                Link folder atau file Google Drive
              </label>
              <div className='flex flex-col gap-2 sm:flex-row'>
                <Input
                  id='drive-url'
                  value={driveUrl}
                  onChange={(event) => setDriveUrl(event.target.value)}
                  className='flex-1'
                  placeholder='https://drive.google.com/drive/folders/...'
                  disabled={isBusy}
                />
                <Button
                  type='button'
                  variant='outline'
                  className='shrink-0'
                  onClick={handleFetchDrive}
                  disabled={isBusy || !driveUrl.trim()}>
                  {isFetchingDrive ? (
                    <>
                      <Loader2 className='h-4 w-4 animate-spin' />
                      Mengambil...
                    </>
                  ) : (
                    <>
                      <Link2 className='h-4 w-4' />
                      Ambil File
                    </>
                  )}
                </Button>
              </div>
              <p className='text-[11px] text-muted-foreground'>
                Folder untuk banyak file BCA, atau 1 file seperti mutasi Jenius. File harus dibagikan
                “Anyone with the link”.
              </p>
            </div>

            {files.length > 0 && (
              <div className='space-y-2'>
                {files.map((file, index) => (
                  <div
                    key={`${file.name}-${file.size}-${file.lastModified}`}
                    className='flex items-center gap-3 rounded-lg border border-border/60 px-3 py-2.5'>
                    <FileText className='h-4 w-4 shrink-0 text-primary' />
                    <div className='min-w-0 flex-1'>
                      <p className='truncate text-sm font-medium'>{file.name}</p>
                      <p className='text-[11px] text-muted-foreground'>
                        {formatFileSize(file.size)}
                        {detectPlatformFromFileName(file.name)
                          ? ` · ${detectPlatformFromFileName(file.name)}`
                          : ''}
                      </p>
                    </div>
                    <Button
                      type='button'
                      variant='ghost'
                      size='icon'
                      className='h-8 w-8'
                      disabled={isBusy}
                      onClick={() => setFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                      aria-label={`Hapus ${file.name}`}>
                      <X className='h-4 w-4' />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {progress && (
              <div className='space-y-2 rounded-lg border border-primary/20 bg-primary/5 p-3'>
                <div className='flex items-center justify-between gap-3 text-xs'>
                  <span className='min-w-0 truncate'>
                    {progress.status} · {progress.fileName}
                  </span>
                  <span className='shrink-0'>{Math.round(overallProgress)}%</span>
                </div>
                <div className='h-2 overflow-hidden rounded-full bg-muted'>
                  <div
                    className='h-full rounded-full bg-primary transition-[width]'
                    style={{ width: `${Math.max(2, overallProgress)}%` }}
                  />
                </div>
              </div>
            )}

            {fileErrors.length > 0 && (
              <div className='space-y-1 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300'>
                {fileErrors.map((error) => (
                  <p key={error} className='flex gap-2'>
                    <AlertTriangle className='mt-0.5 h-3.5 w-3.5 shrink-0' />
                    <span>{error}</span>
                  </p>
                ))}
              </div>
            )}

            <div className='flex justify-end'>
              <Button type='button' onClick={handleParse} disabled={files.length === 0 || isBusy}>
                {progress ? (
                  <>
                    <Loader2 className='h-4 w-4 animate-spin' />
                    Membaca...
                  </>
                ) : (
                  <>
                    <FileText className='h-4 w-4' />
                    Baca {files.length || ''} File
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {drafts.length > 0 && (
          <Card className='overflow-hidden'>
            <CardHeader className='border-b border-border/50 px-4 py-3 md:px-6 md:py-4'>
              <div className='flex flex-wrap items-center justify-between gap-3'>
                <div>
                  <CardTitle className='text-base md:text-lg'>2. Review Pengeluaran</CardTitle>
                  <CardDescription className='mt-1'>
                    {selectedDrafts.length} dari {drafts.length} item siap diimpor. Draft tersimpan
                    di perangkat ini meski halaman di-refresh.
                  </CardDescription>
                </div>
                <div className='flex gap-2'>
                  <Button
                    type='button'
                    size='sm'
                    variant='outline'
                    onClick={() =>
                      setDrafts((current) =>
                        current.map((draft) => ({
                          ...draft,
                          included: !duplicateIds.has(draft.id),
                        })),
                      )
                    }>
                    Pilih Semua
                  </Button>
                  <Button
                    type='button'
                    size='sm'
                    variant='ghost'
                    onClick={() =>
                      setDrafts((current) =>
                        current.map((draft) => ({ ...draft, included: false })),
                      )
                    }>
                    Kosongkan
                  </Button>
                  <Button type='button' size='sm' variant='ghost' onClick={clearLocalDraft}>
                    Hapus Draft
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className='p-0'>
              <div className='divide-y divide-border/60'>
                {drafts.map((draft) => {
                  const duplicate = duplicateIds.has(draft.id)
                  return (
                    <article
                      key={draft.id}
                      className={`px-4 py-3 transition-colors md:px-6 md:py-4 ${
                        !draft.included || duplicate ? 'opacity-55' : ''
                      }`}>
                      <div className='flex items-start gap-3'>
                        <input
                          type='checkbox'
                          className='mt-1 h-4 w-4 rounded border-neutral-400 accent-primary dark:border-neutral-400'
                          checked={draft.included && !duplicate}
                          disabled={duplicate}
                          onChange={(event) =>
                            setDrafts((current) =>
                              current.map((item) =>
                                item.id === draft.id
                                  ? { ...item, included: event.target.checked }
                                  : item,
                              ),
                            )
                          }
                          aria-label={`Pilih ${draft.keterangan}`}
                        />
                        <div className='min-w-0 flex-1'>
                          <div className='flex items-start justify-between gap-3'>
                            <div className='min-w-0'>
                              <p className='truncate font-medium leading-snug'>{draft.keterangan}</p>
                              <p className='mt-0.5 text-[11px] text-muted-foreground md:text-sm'>
                                {formatDisplayDate(draft.tanggal)}
                              </p>
                            </div>
                            <p className='shrink-0 text-right text-sm font-semibold text-primary md:text-lg'>
                              {formatCurrency(draft.nominal)}
                            </p>
                          </div>

                          <div className='mt-2 flex items-end justify-between gap-2'>
                            <div className='flex min-w-0 flex-wrap gap-1.5'>
                              <Badge variant='secondary' className='px-2 py-0 text-[10px] md:text-xs'>
                                {draft.platform}
                              </Badge>
                              <Badge className='px-2 py-0 text-[10px] md:text-xs'>
                                {draft.kategori}
                              </Badge>
                              {draft.kategoriJajan && (
                                <Badge variant='outline' className='px-2 py-0 text-[10px] md:text-xs'>
                                  {draft.kategoriJajan}
                                </Badge>
                              )}
                              {duplicate && (
                                <Badge variant='outline' className='px-2 py-0 text-[10px] text-amber-600'>
                                  Sudah ada
                                </Badge>
                              )}
                              {!duplicate && draft.confidence < 0.85 && (
                                <Badge variant='outline' className='px-2 py-0 text-[10px] text-amber-600'>
                                  Perlu dicek
                                </Badge>
                              )}
                            </div>
                            <div className='flex shrink-0 gap-0.5'>
                              <Button
                                type='button'
                                variant='ghost'
                                size='icon'
                                className='h-8 w-8'
                                onClick={() => setEditingDraft(draft)}
                                aria-label='Edit hasil impor'>
                                <Pencil className='h-3.5 w-3.5' />
                              </Button>
                              <Button
                                type='button'
                                variant='ghost'
                                size='icon'
                                className='h-8 w-8'
                                onClick={() =>
                                  setDrafts((current) => current.filter((item) => item.id !== draft.id))
                                }
                                aria-label='Hapus hasil impor'>
                                <Trash2 className='h-3.5 w-3.5 text-destructive' />
                              </Button>
                            </div>
                          </div>
                          <p className='mt-1.5 truncate text-[10px] text-muted-foreground'>
                            Sumber: {draft.sourceFile}
                          </p>
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>

              <div className='flex flex-col gap-3 border-t border-border/60 bg-muted/10 px-4 py-4 sm:flex-row sm:items-center sm:justify-between md:px-6'>
                <p className='text-xs text-muted-foreground'>
                  Item berlabel “Sudah ada” otomatis dilewati. Top up e-wallet dan transfer antar
                  rekening bisa dilepas sebelum impor.
                </p>
                <Button
                  type='button'
                  onClick={handleSubmit}
                  disabled={selectedDrafts.length === 0 || isSubmitting || !writeEnabled}>
                  {isSubmitting ? (
                    <>
                      <Loader2 className='h-4 w-4 animate-spin' />
                      Mengimpor...
                    </>
                  ) : (
                    <>
                      <Upload className='h-4 w-4' />
                      Impor {selectedDrafts.length} Pengeluaran
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {editingDraft && (
        <ImportExpenseEditDialog
          key={editingDraft.id}
          open
          onOpenChange={(open) => {
            if (!open) setEditingDraft(null)
          }}
          draft={editingDraft}
          activeSheet={activeSheet}
          categories={categories}
          onSave={updateDraft}
        />
      )}
    </>
  )
}
