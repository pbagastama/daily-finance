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

export const SHEET_TABS = [
  'November',
  'Desember',
  'Januari 26',
  'Februari 26',
  'Maret 26',
  'April 26',
  'Mei 26',
  'Juni 2026',
  'Summary',
] as const

export type SheetTab = (typeof SHEET_TABS)[number]

export const EXPENSE_SHEET_TABS = SHEET_TABS.filter((tab) => tab !== 'Summary') as Exclude<
  SheetTab,
  'Summary'
>[]

export const PLATFORMS = ['Gopay', 'BCA', 'Jenius', 'Jago'] as const

export const CATEGORIES = [
  'Makan & Jajan',
  'Transportasi',
  'Keluarga',
  'Entertainment & Subs',
  'Credit & Paylater',
  'Staycation',
  'Investasi',
  'Events',
] as const

/** Sheet Nov–Des 2025: Nominal di kolom E. Sheet Jan 2026+: Kategori Jajan di E, Nominal di F. */
export const LEGACY_SHEET_TABS = ['November', 'Desember'] as const

export const KATEGORI_JAJAN = ['Rumah', 'Mall', 'Kantor'] as const

export function sheetHasKategoriJajan(sheet: Exclude<SheetTab, 'Summary'>): boolean {
  return !(LEGACY_SHEET_TABS as readonly string[]).includes(sheet)
}

export function getDefaultSheetTab(): Exclude<SheetTab, 'Summary'> {
  const now = new Date()
  const month = now.getMonth()
  const year = now.getFullYear()

  const mapping: Record<string, Exclude<SheetTab, 'Summary'>> = {
    '10-2025': 'November',
    '11-2025': 'Desember',
    '0-2026': 'Januari 26',
    '1-2026': 'Februari 26',
    '2-2026': 'Maret 26',
    '3-2026': 'April 26',
    '4-2026': 'Mei 26',
    '5-2026': 'Juni 2026',
  }

  return mapping[`${month}-${year}`] ?? 'Juni 2026'
}

export const QUERY_KEYS = {
  expenses: (sheet: string) => ['expenses', sheet] as const,
}

export const REFETCH_INTERVAL = 30_000
