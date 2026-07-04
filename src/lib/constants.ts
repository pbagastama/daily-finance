export const SHEET_ID = import.meta.env.VITE_SHEET_ID as string

function normalizeAppsScriptUrl(raw: string | undefined): string | undefined {
  const value = raw?.trim()
  if (!value) return undefined

  if (value.startsWith('http://') || value.startsWith('https://')) {
    return value.replace(/\/dev(\?.*)?$/, '/exec$1')
  }

  // User pasted only the deployment ID fragment
  return `https://script.google.com/macros/s/${value}/exec`
}

export const APPS_SCRIPT_URL = normalizeAppsScriptUrl(
  import.meta.env.VITE_APPS_SCRIPT_URL as string | undefined,
)

export const DEFAULT_SHEET_TABS = [
  'November',
  'Desember',
  'Januari 26',
  'Februari 26',
  'Maret 26',
  'April 26',
  'Mei 26',
  'Juni 2026',
] as const

/** @deprecated Gunakan DEFAULT_SHEET_TABS — daftar tab sekarang di-fetch dinamis dari Google Sheets */
export const EXPENSE_SHEET_TABS = [...DEFAULT_SHEET_TABS]

export type ExpenseSheetTab = string

export const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const

export function formatSheetTabName(month: number, year: number): string {
  const name = MONTH_NAMES[month]
  if (year === 2025 && (month === 10 || month === 11)) return name
  if (year > 2026 || (year === 2026 && month >= 5)) return `${name} ${year}`
  if (year === 2026) return `${name} 26`
  return `${name} ${year}`
}

export function parseSheetTabName(tab: string): { month: number; year: number } | null {
  const trimmed = tab.trim()

  const fullYear = trimmed.match(/^(\S+)\s+(\d{4})$/)
  if (fullYear) {
    const monthIdx = MONTH_NAMES.findIndex(
      (m) => m.toLowerCase() === fullYear[1].toLowerCase(),
    )
    if (monthIdx >= 0) return { month: monthIdx, year: Number(fullYear[2]) }
  }

  const shortYear = trimmed.match(/^(\S+)\s+(\d{2})$/)
  if (shortYear) {
    const monthIdx = MONTH_NAMES.findIndex(
      (m) => m.toLowerCase() === shortYear[1].toLowerCase(),
    )
    if (monthIdx >= 0) return { month: monthIdx, year: 2000 + Number(shortYear[2]) }
  }

  const monthIdx = MONTH_NAMES.findIndex((m) => m.toLowerCase() === trimmed.toLowerCase())
  if (monthIdx >= 10) return { month: monthIdx, year: 2025 }

  return null
}

export function sortSheetTabs(tabs: string[]): string[] {
  return [...tabs].sort((a, b) => {
    const pa = parseSheetTabName(a)
    const pb = parseSheetTabName(b)
    if (!pa && !pb) return a.localeCompare(b)
    if (!pa) return 1
    if (!pb) return -1
    if (pa.year !== pb.year) return pa.year - pb.year
    return pa.month - pb.month
  })
}

export function getNextMonthSheetName(existingTabs: string[]): string {
  let latest: { month: number; year: number } | null = null

  for (const tab of existingTabs) {
    const parsed = parseSheetTabName(tab)
    if (!parsed) continue
    if (
      !latest ||
      parsed.year > latest.year ||
      (parsed.year === latest.year && parsed.month > latest.month)
    ) {
      latest = parsed
    }
  }

  if (!latest) {
    const now = new Date()
    return formatSheetTabName(now.getMonth(), now.getFullYear())
  }

  let nextMonth = latest.month + 1
  let nextYear = latest.year
  if (nextMonth > 11) {
    nextMonth = 0
    nextYear++
  }

  return formatSheetTabName(nextMonth, nextYear)
}

export function getDefaultMonthYear(existingTabs: string[]): { month: number; year: number } {
  const parsed = parseSheetTabName(getNextMonthSheetName(existingTabs))
  if (parsed) return parsed

  const now = new Date()
  return { month: now.getMonth(), year: now.getFullYear() }
}

export const PLATFORMS = ['Gopay', 'BCA', 'Jenius', 'Jago'] as const

export const DEFAULT_CATEGORIES = [
  'Makan & Jajan',
  'Transportasi',
  'Keluarga',
  'Entertainment & Subs',
  'Credit & Paylater',
  'Staycation',
  'Investasi',
  'Events',
] as const

export const CATEGORIES = [...DEFAULT_CATEGORIES]

export const CATEGORIES_STORAGE_KEY = 'daily-finance-categories'

export function loadStoredCategories(): string[] {
  try {
    const raw = localStorage.getItem(CATEGORIES_STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is string => typeof item === 'string')
  } catch {
    return []
  }
}

export function saveStoredCategories(categories: string[]) {
  localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(categories))
}

export function mergeCategories(...sources: string[][]): string[] {
  const custom = new Set<string>(loadStoredCategories())

  for (const source of sources) {
    for (const cat of source) {
      const trimmed = cat.trim()
      if (
        trimmed &&
        !(DEFAULT_CATEGORIES as readonly string[]).includes(trimmed)
      ) {
        custom.add(trimmed)
      }
    }
  }

  saveStoredCategories([...custom].sort((a, b) => a.localeCompare(b, 'id')))

  return [
    ...DEFAULT_CATEGORIES,
    ...[...custom].sort((a, b) => a.localeCompare(b, 'id')),
  ]
}

/** Sheet Nov–Des 2025: Nominal di kolom E. Sheet Jan 2026+: Kategori Jajan di E, Nominal di F. */
export const LEGACY_SHEET_TABS = ['November', 'Desember'] as const

export const KATEGORI_JAJAN = ['Rumah', 'Mall', 'Kantor'] as const

export function sheetHasKategoriJajan(sheet: string): boolean {
  return !(LEGACY_SHEET_TABS as readonly string[]).includes(sheet)
}

export function getDefaultSheetTab(tabs?: string[]): string {
  const now = new Date()
  const preferred = formatSheetTabName(now.getMonth(), now.getFullYear())
  const available = tabs ?? [...DEFAULT_SHEET_TABS]

  if (available.includes(preferred)) return preferred

  const sorted = sortSheetTabs(available)
  return sorted[sorted.length - 1] ?? 'Juni 2026'
}

export const QUERY_KEYS = {
  expenses: (sheet: string) => ['expenses', sheet] as const,
  sheetTabs: ['sheet-tabs'] as const,
}

export const SHEET_TABS_STORAGE_KEY = 'daily-finance-sheet-tabs'

export function loadStoredSheetTabs(): string[] {
  try {
    const raw = localStorage.getItem(SHEET_TABS_STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((tab): tab is string => typeof tab === 'string')
  } catch {
    return []
  }
}

export function saveStoredSheetTabs(tabs: string[]) {
  localStorage.setItem(SHEET_TABS_STORAGE_KEY, JSON.stringify(sortSheetTabs(tabs)))
}

export function mergeSheetTabLists(...sources: string[][]): string[] {
  const unique = new Set<string>()
  for (const source of sources) {
    for (const tab of source) unique.add(tab)
  }
  return sortSheetTabs([...unique])
}

export const REFETCH_INTERVAL = 30_000
