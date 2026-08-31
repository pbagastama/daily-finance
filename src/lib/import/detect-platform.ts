import type { StatementPlatform } from '@/lib/import/types'

const FILE_PLATFORM_PATTERN =
  /(?:^|[^a-z])(bca|jenius|jago|gopay|gojek|go-pay|gopaylater)(?:[^a-z]|$)/i

export function detectPlatformFromFileName(fileName: string): StatementPlatform | null {
  const match = fileName.match(FILE_PLATFORM_PATTERN)
  if (!match) return null

  const value = match[1].toLowerCase()
  if (value === 'bca') return 'BCA'
  if (value === 'jenius') return 'Jenius'
  if (value === 'jago') return 'Jago'
  return 'Gopay'
}

export function detectPlatformFromFiles(files: File[]): StatementPlatform | null {
  const detected = new Set(
    files
      .map((file) => detectPlatformFromFileName(file.name))
      .filter((platform): platform is StatementPlatform => platform !== null),
  )
  if (detected.size === 1) return [...detected][0]
  return null
}
