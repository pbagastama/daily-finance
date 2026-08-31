export interface Expense {
  id: string
  rowIndex: number
  tanggal: Date
  platform: string
  kategori: string
  keterangan: string
  kategoriJajan?: string
  nominal: number
}

export interface ExpenseInput {
  tanggal: Date
  platform: string
  kategori: string
  keterangan: string
  kategoriJajan?: string
  nominal: number
}

export interface CategorySummary {
  kategori: string
  total: number
}

export interface PlatformSummary {
  platform: string
  total: number
}

export interface KategoriJajanSummary {
  kategoriJajan: string
  total: number
}

export interface ExpenseStats {
  total: number
  count: number
  byCategory: CategorySummary[]
  byPlatform: PlatformSummary[]
  byKategoriJajan: KategoriJajanSummary[]
}

export type SheetAction = 'create' | 'update' | 'delete' | 'batchCreate' | 'createSheet'

export interface SheetMutationPayload {
  action: SheetAction
  sheet: string
  rowIndex?: number
  data?: ExpenseInput
  items?: ExpenseInput[]
  templateSheet?: string
  requestId?: string
}

export interface BatchCreateResult {
  created: Expense[]
  skipped: number
}
