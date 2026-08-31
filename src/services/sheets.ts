import {
  APPS_SCRIPT_URL,
  DEFAULT_SHEET_TABS,
  filterExpenseSheetTabs,
  formatSheetTabName,
  loadStoredSheetTabs,
  mergeSheetTabLists,
  saveStoredSheetTabs,
  SHEET_ID,
  sortSheetTabs,
} from '@/lib/constants'
import type {
  BatchCreateResult,
  Expense,
  ExpenseInput,
  SheetMutationPayload,
} from '@/types/expense'
import { parseSheetDate } from '@/lib/utils'

interface GvizCell {
  v?: unknown
  f?: string
}

interface GvizRow {
  c: (GvizCell | null)[]
}

interface GvizCol {
  id: string
  label?: string
  type?: string
}

interface GvizResponse {
  table: {
    cols: GvizCol[]
    rows: GvizRow[]
  }
}

interface SheetColumnMap {
  tanggal: number
  platform: number
  kategori: number
  keterangan: number
  nominal: number
  kategoriJajan?: number
}

function normalizeHeader(label: string): string {
  return label.trim().toLowerCase()
}

function buildColumnMap(cols: GvizCol[]): SheetColumnMap {
  const map: Partial<SheetColumnMap> = {}

  cols.forEach((col, index) => {
    const label = normalizeHeader(col.label ?? '')

    if (label === 'tanggal') map.tanggal = index
    if (label === 'platform') map.platform = index
    if (label === 'kategori') map.kategori = index
    if (label === 'keterangan') map.keterangan = index
    if (label === 'kategori jajan') map.kategoriJajan = index
    if (label.startsWith('nominal')) map.nominal = index
  })

  return {
    tanggal: map.tanggal ?? 0,
    platform: map.platform ?? 1,
    kategori: map.kategori ?? 2,
    keterangan: map.keterangan ?? 3,
    nominal: map.nominal ?? 4,
    kategoriJajan: map.kategoriJajan,
  }
}

function getCellValue(cells: (GvizCell | null)[], index: number): unknown {
  return cells[index]?.v
}

function parseNominal(value: unknown): number {
  if (typeof value === 'number') return value
  return Number(String(value ?? '').replace(/[^\d.-]/g, '')) || 0
}

function mapRowToExpense(
  sheet: string,
  rowIndex: number,
  cells: (GvizCell | null)[],
  columns: SheetColumnMap,
): Expense | null {
  const tanggal = parseSheetDate(getCellValue(cells, columns.tanggal))
  const platform = String(getCellValue(cells, columns.platform) ?? '').trim()
  const kategori = String(getCellValue(cells, columns.kategori) ?? '').trim()
  const keterangan = String(getCellValue(cells, columns.keterangan) ?? '').trim()
  const nominalRaw = getCellValue(cells, columns.nominal)
  const kategoriJajan =
    columns.kategoriJajan !== undefined
      ? String(getCellValue(cells, columns.kategoriJajan) ?? '').trim() || undefined
      : undefined

  if (!tanggal && !platform && !kategori && !keterangan && !nominalRaw) {
    return null
  }

  const nominal = parseNominal(nominalRaw)

  if (!tanggal) return null

  return {
    id: `${sheet}-${rowIndex}`,
    rowIndex,
    tanggal,
    platform,
    kategori,
    keterangan,
    kategoriJajan,
    nominal,
  }
}

function parseGvizResponse(text: string): GvizResponse {
  const json = text.replace(/^[\s\S]*?google\.visualization\.Query\.setResponse\(/, '').replace(/\);?\s*$/, '')
  return JSON.parse(json) as GvizResponse
}

function mapApiExpense(raw: Record<string, unknown>): Expense {
  return {
    id: String(raw.id),
    rowIndex: Number(raw.rowIndex),
    tanggal: new Date(String(raw.tanggal)),
    platform: String(raw.platform ?? ''),
    kategori: String(raw.kategori ?? ''),
    keterangan: String(raw.keterangan ?? ''),
    kategoriJajan: raw.kategoriJajan ? String(raw.kategoriJajan) : undefined,
    nominal: Number(raw.nominal ?? 0),
  }
}

export async function fetchExpensesFromGviz(sheet: string): Promise<Expense[]> {
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(sheet)}`
  const response = await fetch(url)

  if (!response.ok) {
    throw new Error(`Gagal memuat data dari Google Sheet (${response.status})`)
  }

  const text = await response.text()
  const data = parseGvizResponse(text)
  const columns = buildColumnMap(data.table.cols)

  const expenses = data.table.rows
    .map((row, index) => mapRowToExpense(sheet, index + 2, row.c, columns))
    .filter((expense): expense is Expense => expense !== null)

  return dedupeExpensesByRowIndex(expenses)
}

function dedupeExpensesByRowIndex(expenses: Expense[]): Expense[] {
  const byRowIndex = new Map<number, Expense>()

  for (const expense of expenses) {
    byRowIndex.set(expense.rowIndex, expense)
  }

  return [...byRowIndex.values()].sort((a, b) => b.tanggal.getTime() - a.tanggal.getTime())
}

export async function fetchExpensesFromAppsScript(sheet: string): Promise<Expense[]> {
  if (!APPS_SCRIPT_URL) {
    throw new Error('Apps Script URL belum dikonfigurasi')
  }

  const url = `${APPS_SCRIPT_URL}?sheet=${encodeURIComponent(sheet)}`
  const response = await fetch(url)

  if (!response.ok) {
    throw new Error(`Gagal memuat data dari Apps Script (${response.status})`)
  }

  const result = await parseAppsScriptJson<{
    success: boolean
    data?: Record<string, unknown>[]
    error?: string
  }>(response)

  if (!result.success || !Array.isArray(result.data)) {
    throw new Error(result.error ?? 'Gagal memuat data dari Apps Script')
  }

  return dedupeExpensesByRowIndex(result.data.map(mapApiExpense))
}

/** Baca via Apps Script jika tersedia (rowIndex akurat), fallback ke gviz publik. */
export async function fetchExpenses(sheet: string): Promise<Expense[]> {
  if (APPS_SCRIPT_URL) {
    try {
      return await fetchExpensesFromAppsScript(sheet)
    } catch {
      return fetchExpensesFromGviz(sheet)
    }
  }

  return fetchExpensesFromGviz(sheet)
}

async function parseAppsScriptJson<T>(response: Response): Promise<T> {
  const text = await response.text()

  if (text.trimStart().startsWith('<!')) {
    throw new Error(
      'Apps Script mengembalikan HTML, bukan JSON. Pastikan VITE_APPS_SCRIPT_URL adalah URL deployment lengkap (…/exec) dan Web App sudah di-deploy dengan akses "Anyone".',
    )
  }

  try {
    return JSON.parse(text) as T
  } catch {
    throw new Error('Respons Apps Script bukan JSON yang valid.')
  }
}

export function isWriteEnabled(): boolean {
  return Boolean(APPS_SCRIPT_URL)
}

function isValidSheetTabList(data: unknown): data is string[] {
  return (
    Array.isArray(data) &&
    data.length > 0 &&
    data.every((item) => typeof item === 'string' && item.length > 0)
  )
}

function generateSheetCandidates(): string[] {
  const candidates = mergeSheetTabLists(
    [...DEFAULT_SHEET_TABS],
    loadStoredSheetTabs(),
  )

  const currentYear = new Date().getFullYear()
  for (let year = 2025; year <= currentYear + 1; year++) {
    for (let month = 0; month < 12; month++) {
      candidates.push(formatSheetTabName(month, year))
    }
  }

  return sortSheetTabs(candidates)
}

let cachedFallbackSig: string | null = null

async function getGvizFallbackSig(): Promise<string> {
  if (cachedFallbackSig) return cachedFallbackSig

  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent('November')}`
  const response = await fetch(url)
  const text = await response.text()
  cachedFallbackSig = text.match(/"sig":"(\d+)"/)?.[1] ?? ''
  return cachedFallbackSig
}

function isExpenseSheetGvizResponse(text: string): boolean {
  if (text.includes('Ringkasan Bulanan')) return false
  if (text.includes('Column 1 ')) return false
  return /Tanggal/i.test(text)
}

async function probeSheetExists(sheetName: string): Promise<boolean> {
  try {
    const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(sheetName)}`
    const response = await fetch(url)
    if (!response.ok) return false

    const text = await response.text()
    if (!text.includes('"cols"') || text.includes('"status":"error"')) return false
    if (!isExpenseSheetGvizResponse(text)) return false

    const sig = text.match(/"sig":"(\d+)"/)?.[1]
    const fallbackSig = await getGvizFallbackSig()
    if (sig && fallbackSig && sig === fallbackSig && sheetName !== 'November') {
      return false
    }

    return true
  } catch {
    return false
  }
}

async function discoverSheetsViaGviz(): Promise<string[]> {
  const candidates = generateSheetCandidates()
  const checks = await Promise.all(
    candidates.map(async (name) => ((await probeSheetExists(name)) ? name : null)),
  )
  return checks.filter((name): name is string => name !== null)
}

async function fetchSheetTabsFromAppsScript(): Promise<string[] | null> {
  if (!APPS_SCRIPT_URL) return null

  const url = `${APPS_SCRIPT_URL}?action=listSheets`
  const response = await fetch(url)
  if (!response.ok) return null

  const result = await parseAppsScriptJson<{
    success: boolean
    data?: unknown
    error?: string
  }>(response)

  if (!result.success || !isValidSheetTabList(result.data)) return null
  return sortSheetTabs(result.data)
}

function resolveSheetTabs(...sources: Array<string[] | null | undefined>): string[] {
  const merged = mergeSheetTabLists(
    [...DEFAULT_SHEET_TABS],
    loadStoredSheetTabs(),
    ...sources.filter((source): source is string[] => Boolean(source?.length)),
  )
  saveStoredSheetTabs(merged)
  return filterExpenseSheetTabs(merged)
}

export async function fetchSheetTabs(): Promise<string[]> {
  try {
    const apiTabs = await fetchSheetTabsFromAppsScript()
    if (apiTabs) return resolveSheetTabs(apiTabs)

    const gvizTabs = await discoverSheetsViaGviz()
    return resolveSheetTabs(gvizTabs)
  } catch {
    const gvizTabs = await discoverSheetsViaGviz().catch(() => [])
    return resolveSheetTabs(gvizTabs)
  }
}

export async function createSheetTab(
  sheetName: string,
  templateSheet?: string,
): Promise<{ sheetName: string }> {
  if (!APPS_SCRIPT_URL) {
    throw new Error('Mode baca saja. Deploy Google Apps Script dan set VITE_APPS_SCRIPT_URL untuk menulis data.')
  }

  const response = await fetch(APPS_SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'createSheet',
      sheet: sheetName,
      templateSheet,
    }),
  })

  if (!response.ok) {
    throw new Error(`Gagal membuat sheet (${response.status})`)
  }

  const result = await parseAppsScriptJson<{
    success: boolean
    data?: { sheetName: string }
    error?: string
  }>(response)

  if (!result.success || !result.data) {
    throw new Error(result.error ?? 'Gagal membuat sheet')
  }

  return result.data
}

export async function mutateExpense(payload: SheetMutationPayload): Promise<Expense | { rowIndex: number }> {
  if (!APPS_SCRIPT_URL) {
    throw new Error('Mode baca saja. Deploy Google Apps Script dan set VITE_APPS_SCRIPT_URL untuk menulis data.')
  }

  const requestId = payload.requestId ?? crypto.randomUUID()

  const response = await fetch(APPS_SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      ...payload,
      requestId,
      data: payload.data
        ? {
            ...payload.data,
            tanggal: payload.data.tanggal.toISOString(),
          }
        : undefined,
    }),
  })

  if (!response.ok) {
    throw new Error(`Gagal menyimpan data (${response.status})`)
  }

  const result = await parseAppsScriptJson<{
    success: boolean
    data?: Record<string, unknown>
    error?: string
  }>(response)

  if (!result.success || !result.data) {
    throw new Error(result.error ?? 'Gagal menyimpan data')
  }

  if (payload.action === 'delete') {
    return { rowIndex: Number(result.data.rowIndex) }
  }

  return mapApiExpense(result.data)
}

export async function batchCreateExpenses(
  sheet: string,
  items: ExpenseInput[],
): Promise<BatchCreateResult> {
  if (!APPS_SCRIPT_URL) {
    throw new Error('Mode baca saja. Deploy Google Apps Script dan set VITE_APPS_SCRIPT_URL untuk menulis data.')
  }

  if (items.length === 0) {
    return { created: [], skipped: 0 }
  }

  const response = await fetch(APPS_SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'batchCreate',
      sheet,
      requestId: crypto.randomUUID(),
      items: items.map((item) => ({
        ...item,
        tanggal: item.tanggal.toISOString(),
      })),
    }),
  })

  if (!response.ok) {
    throw new Error(`Gagal mengimpor data (${response.status})`)
  }

  const result = await parseAppsScriptJson<{
    success: boolean
    data?: { created?: Record<string, unknown>[]; skipped?: number }
    error?: string
  }>(response)

  if (!result.success || !result.data || !Array.isArray(result.data.created)) {
    throw new Error(result.error ?? 'Gagal mengimpor data')
  }

  return {
    created: result.data.created.map(mapApiExpense),
    skipped: Number(result.data.skipped ?? 0),
  }
}

export interface DriveFetchedFile {
  name: string
  mimeType: string
  size: number
  contentBase64: string
}

function guessFileMime(name: string, mimeType: string): string {
  if (mimeType && mimeType !== 'application/octet-stream') return mimeType
  const extension = name.split('.').pop()?.toLowerCase()
  if (extension === 'pdf') return 'application/pdf'
  if (extension === 'png') return 'image/png'
  if (extension === 'jpg' || extension === 'jpeg') return 'image/jpeg'
  if (extension === 'webp') return 'image/webp'
  return mimeType || 'application/octet-stream'
}

export function driveFileToBrowserFile(file: DriveFetchedFile): File {
  const binary = atob(file.contentBase64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index++) {
    bytes[index] = binary.charCodeAt(index)
  }

  return new File([bytes], file.name, {
    type: guessFileMime(file.name, file.mimeType),
    lastModified: Date.now(),
  })
}

export async function fetchDriveFiles(driveUrl: string): Promise<File[]> {
  if (!APPS_SCRIPT_URL) {
    throw new Error('Mode baca saja. Deploy Apps Script untuk mengambil file dari Google Drive.')
  }

  const response = await fetch(APPS_SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'fetchDrive',
      driveUrl,
    }),
  })

  if (!response.ok) {
    throw new Error(`Gagal mengambil file Google Drive (${response.status})`)
  }

  const result = await parseAppsScriptJson<{
    success: boolean
    data?: { files?: DriveFetchedFile[] }
    error?: string
  }>(response)

  if (!result.success || !Array.isArray(result.data?.files)) {
    throw new Error(result.error ?? 'Gagal mengambil file Google Drive')
  }

  if (result.data.files.length === 0) {
    throw new Error('Tidak ada PDF atau gambar mutasi di link Google Drive tersebut')
  }

  return result.data.files.map(driveFileToBrowserFile)
}

export function computeStats(expenses: Expense[]) {
  const total = expenses.reduce((sum, item) => sum + item.nominal, 0)

  const categoryMap = new Map<string, number>()
  const platformMap = new Map<string, number>()

  for (const expense of expenses) {
    categoryMap.set(expense.kategori, (categoryMap.get(expense.kategori) ?? 0) + expense.nominal)
    platformMap.set(expense.platform, (platformMap.get(expense.platform) ?? 0) + expense.nominal)
  }

  const byCategory = [...categoryMap.entries()]
    .map(([kategori, amount]) => ({ kategori, total: amount }))
    .sort((a, b) => b.total - a.total)

  const byPlatform = [...platformMap.entries()]
    .map(([platform, amount]) => ({ platform, total: amount }))
    .sort((a, b) => b.total - a.total)

  const jajanMap = new Map<string, number>()

  for (const expense of expenses) {
    if (!expense.kategoriJajan) continue
    jajanMap.set(
      expense.kategoriJajan,
      (jajanMap.get(expense.kategoriJajan) ?? 0) + expense.nominal,
    )
  }

  const byKategoriJajan = [...jajanMap.entries()]
    .map(([kategoriJajan, amount]) => ({ kategoriJajan, total: amount }))
    .sort((a, b) => b.total - a.total)

  return {
    total,
    count: expenses.length,
    byCategory,
    byPlatform,
    byKategoriJajan,
  }
}
