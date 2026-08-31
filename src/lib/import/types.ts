import type { ExpenseInput } from '@/types/expense'

export const STATEMENT_PLATFORMS = ['BCA', 'Jenius', 'Jago', 'Gopay'] as const

export type StatementPlatform = (typeof STATEMENT_PLATFORMS)[number]

export type ExtractionMethod = 'pdf-text' | 'ocr'

export interface ImportedExpenseDraft extends ExpenseInput {
  id: string
  sourceFile: string
  rawText: string
  confidence: number
  included: boolean
}

export interface ExtractedStatement {
  text: string
  method: ExtractionMethod
}

export interface ImportProgress {
  fileIndex: number
  fileCount: number
  fileName: string
  progress: number
  status: string
}
