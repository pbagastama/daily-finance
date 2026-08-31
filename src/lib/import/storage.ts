import type { ImportedExpenseDraft, StatementPlatform } from '@/lib/import/types'
import { STATEMENT_PLATFORMS } from '@/lib/import/types'
import { toLocalDateKey } from '@/lib/utils'

export const IMPORT_DRAFT_STORAGE_KEY = 'daily-finance-import-draft'

interface SerializedImportDraft {
  version: 1
  platform: StatementPlatform
  sheet: string
  driveUrl: string
  fileErrors: string[]
  drafts: SerializedExpenseDraft[]
  updatedAt: number
}

interface SerializedExpenseDraft {
  id: string
  sourceFile: string
  rawText: string
  confidence: number
  included: boolean
  tanggal: string
  platform: string
  kategori: string
  keterangan: string
  kategoriJajan?: string
  nominal: number
}

export interface StoredImportDraft {
  platform: StatementPlatform
  sheet: string
  driveUrl: string
  fileErrors: string[]
  drafts: ImportedExpenseDraft[]
}

function parseLocalDate(value: string): Date {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  }

  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed
}

export function loadImportDraft(): StoredImportDraft | null {
  try {
    const raw = localStorage.getItem(IMPORT_DRAFT_STORAGE_KEY)
    if (!raw) return null

    const parsed = JSON.parse(raw) as SerializedImportDraft
    if (parsed.version !== 1 || !Array.isArray(parsed.drafts)) return null

    const platform = STATEMENT_PLATFORMS.includes(parsed.platform as StatementPlatform)
      ? (parsed.platform as StatementPlatform)
      : 'BCA'

    return {
      platform,
      sheet: typeof parsed.sheet === 'string' ? parsed.sheet : '',
      driveUrl: typeof parsed.driveUrl === 'string' ? parsed.driveUrl : '',
      fileErrors: Array.isArray(parsed.fileErrors)
        ? parsed.fileErrors.filter((item): item is string => typeof item === 'string')
        : [],
      drafts: parsed.drafts.map((draft) => ({
        id: draft.id,
        sourceFile: draft.sourceFile,
        rawText: draft.rawText ?? '',
        confidence: Number(draft.confidence) || 0,
        included: Boolean(draft.included),
        tanggal: parseLocalDate(draft.tanggal),
        platform: draft.platform,
        kategori: draft.kategori,
        keterangan: draft.keterangan,
        kategoriJajan: draft.kategoriJajan,
        nominal: Number(draft.nominal) || 0,
      })),
    }
  } catch {
    return null
  }
}

export function saveImportDraft(state: StoredImportDraft) {
  if (state.drafts.length === 0 && !state.driveUrl.trim() && state.fileErrors.length === 0) {
    clearImportDraft()
    return
  }

  const payload: SerializedImportDraft = {
    version: 1,
    platform: state.platform,
    sheet: state.sheet,
    driveUrl: state.driveUrl,
    fileErrors: state.fileErrors,
    updatedAt: Date.now(),
    drafts: state.drafts.map((draft) => ({
      id: draft.id,
      sourceFile: draft.sourceFile,
      rawText: draft.rawText,
      confidence: draft.confidence,
      included: draft.included,
      tanggal: toLocalDateKey(draft.tanggal),
      platform: draft.platform,
      kategori: draft.kategori,
      keterangan: draft.keterangan,
      kategoriJajan: draft.kategoriJajan,
      nominal: draft.nominal,
    })),
  }

  localStorage.setItem(IMPORT_DRAFT_STORAGE_KEY, JSON.stringify(payload))
}

export function clearImportDraft() {
  localStorage.removeItem(IMPORT_DRAFT_STORAGE_KEY)
}
