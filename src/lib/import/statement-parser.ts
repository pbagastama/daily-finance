import type { ImportedExpenseDraft, StatementPlatform } from '@/lib/import/types'

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const MONTHS: Record<string, number> = {
  jan: 0,
  januari: 0,
  feb: 1,
  februari: 1,
  mar: 2,
  maret: 2,
  apr: 3,
  april: 3,
  may: 4,
  mei: 4,
  jun: 5,
  juni: 5,
  jul: 6,
  juli: 6,
  agu: 7,
  agt: 7,
  aug: 7,
  agustus: 7,
  august: 7,
  sep: 8,
  september: 8,
  oct: 9,
  okt: 9,
  oktober: 9,
  nov: 10,
  november: 10,
  dec: 11,
  des: 11,
  desember: 11,
  december: 11,
}

const WORD_DATE =
  String.raw`\d{1,2}\s+(?:Jan(?:uari)?|Feb(?:ruari)?|Mar(?:et)?|Apr(?:il)?|May|Mei|Jun(?:i)?|Jul(?:i)?|Agu(?:stus)?|Agt|Aug(?:ust|ustus)?|Sep(?:tember)?|Oct|Okt(?:ober)?|Nov(?:ember)?|Dec(?:ember)?|Des(?:ember)?)(?:\s+\d{2,4})?`
const NUMERIC_DATE = String.raw`\d{1,2}[/-]\d{1,2}[/-]\d{2,4}`
const DATE_PREFIX = new RegExp(`^(${NUMERIC_DATE}|${WORD_DATE})\\b\\s*`, 'i')
const MONEY_PATTERN =
  String.raw`(?:Rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?|\d{4,}(?:[.,]\d{2})?)`
const TIME_PATTERN = /^\d{1,2}[:.]\d{2}(?:[:.]\d{2})?$/
const JENIUS_CATEGORY_MAP: Record<string, string> = {
  'food & drinks': 'Makan & Jajan',
  'food and drinks': 'Makan & Jajan',
  transportation: 'Transportasi',
  'movies & music': 'Entertainment & Subs',
  'hobby & entertainment': 'Entertainment & Subs',
  'credit card': 'Credit & Paylater',
  loans: 'Credit & Paylater',
  'gift & charity': 'Events',
  gift: 'Events',
  children: 'Keluarga',
  'cost & taxes': 'Belanja',
  'top up e-wallet': 'Belanja',
  'transfer to other account': 'Belanja',
}

const NOISE_LINE =
  /^(?:transaction history|date & time|transaction id|disclaimer|catatan:|halaman|periode|mata uang|no\.?\s*rekening|account holder|account number|showing transactions|incoming:|outgoing:|smbci care|pt bank|bca berhak|apabila nasabah|\d+\s+of\s+\d+|tanggal\s+keterangan|mutasi\s+rekening)\b/i

function inferYear(fileName: string): number {
  const compactDate = fileName.match(/(?:^|\D)(\d{2})(\d{2})(\d{2})(?:\D|$)/)
  if (compactDate) return 2000 + Number(compactDate[3])
  return new Date().getFullYear()
}

function parseDate(value: string, fallbackYear: number): Date | null {
  const numeric = value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/)
  if (numeric) {
    const year = Number(numeric[3]) < 100 ? 2000 + Number(numeric[3]) : Number(numeric[3])
    const date = new Date(year, Number(numeric[2]) - 1, Number(numeric[1]))
    return Number.isNaN(date.getTime()) ? null : date
  }

  const word = value.match(/^(\d{1,2})\s+([A-Za-z]+)(?:\s+(\d{2,4}))?$/)
  if (!word) return null

  const month = MONTHS[word[2].toLowerCase()]
  if (month === undefined) return null

  const rawYear = word[3] ? Number(word[3]) : fallbackYear
  const year = rawYear < 100 ? 2000 + rawYear : rawYear
  const date = new Date(year, month, Number(word[1]))
  return Number.isNaN(date.getTime()) ? null : date
}

function parseMoney(value: string): number {
  let normalized = value.replace(/[^\d.,-]/g, '')
  const lastComma = normalized.lastIndexOf(',')
  const lastDot = normalized.lastIndexOf('.')

  if (lastComma >= 0 && lastDot >= 0) {
    const decimalSeparator = lastComma > lastDot ? ',' : '.'
    const thousandsSeparator = decimalSeparator === ',' ? '.' : ','
    normalized = normalized.split(thousandsSeparator).join('')
    normalized = normalized.replace(decimalSeparator, '.')
  } else if (lastComma >= 0) {
    const decimals = normalized.length - lastComma - 1
    normalized = decimals === 2 ? normalized.replace(',', '.') : normalized.replaceAll(',', '')
  } else if (lastDot >= 0) {
    const decimals = normalized.length - lastDot - 1
    if (decimals !== 2) normalized = normalized.replaceAll('.', '')
  }

  return Math.abs(Number(normalized)) || 0
}

function cleanDescription(value: string): string {
  return value
    .replace(/\s+/g, ' ')
    .replace(/\s*[-–—]\s*$/, '')
    .replace(/^[|:;\s-]+|[|:;\s-]+$/g, '')
    .trim()
}

function inferCategory(description: string, rawText: string): string {
  const value = `${description} ${rawText}`.toLowerCase()

  if (
    /\b(food|drink|restaurant|resto|cafe|coffee|kopi|makan|jajan|gofood|grabfood|solaria|segar[iy]|kimukatsu)\b/.test(
      value,
    )
  ) {
    return 'Makan & Jajan'
  }
  if (
    /\b(transport|gojek|grab|taxi|taksi|travoy|tol|parkir|parking|pertamina|shell|motor)\b/.test(
      value,
    )
  ) {
    return 'Transportasi'
  }
  if (
    /\b(credit card|kartu kredit|paylater|loan|pinjaman|cicilan|principal repayment|interest payment)\b/.test(
      value,
    )
  ) {
    return 'Credit & Paylater'
  }
  if (/\b(netflix|spotify|youtube|cinema|bioskop|movie|music|tix id|subscription)\b/.test(value)) {
    return 'Entertainment & Subs'
  }
  if (/\b(wedding|nikah|charity|hadiah|kado)\b/.test(value) || /\bgift\b/.test(value)) {
    return 'Events'
  }
  if (/\b(hotel|staycation|villa|traveloka|tiket\.com)\b/.test(value)) {
    return 'Staycation'
  }
  if (/\b(keluarga|anak|alfagift|shopee)\b/.test(value)) {
    return 'Keluarga'
  }

  return 'Belanja'
}

function createDraft(
  platform: StatementPlatform,
  fileName: string,
  tanggal: Date,
  description: string,
  nominal: number,
  rawText: string,
  confidence: number,
  kategori?: string,
): ImportedExpenseDraft {
  const keterangan = cleanDescription(description) || 'Transaksi tanpa keterangan'
  return {
    id: crypto.randomUUID(),
    sourceFile: fileName,
    rawText,
    confidence,
    included: true,
    tanggal,
    platform,
    kategori: kategori ?? inferCategory(keterangan, rawText),
    keterangan,
    nominal,
  }
}

function getDatePrefix(line: string): { value: string; rest: string } | null {
  const match = line.match(DATE_PREFIX)
  if (!match) return null
  return { value: match[1], rest: line.slice(match[0].length).trim() }
}

function isRangeHeader(rest: string): boolean {
  return Boolean(rest && DATE_PREFIX.test(rest.replace(/^[-–—]\s*/, '')))
}

function normalizeLines(text: string): string[] {
  return text
    .replace(/\u00a0/g, ' ')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .filter((line) => !NOISE_LINE.test(line))
}

function collectBlock(
  lines: string[],
  startIndex: number,
  stopOnAmount?: (line: string) => boolean,
): string[] {
  const block = [lines[startIndex]]
  for (let index = startIndex + 1; index < lines.length; index++) {
    const line = lines[index]
    if (getDatePrefix(line)) break
    if (NOISE_LINE.test(line)) break
    block.push(line)
    if (stopOnAmount?.(line)) break
    if (block.length >= 12) break
  }
  return block
}

function extractTransactionId(text: string): string {
  return text.match(/\d{8,}@[A-Z0-9]+|\d{14,}[A-Z0-9@]+/i)?.[0] ?? ''
}

function findAmount(
  text: string,
  extraPattern?: RegExp,
): { sign: string; value: string; index: number } | null {
  const pattern = extraPattern ?? new RegExp(`([+\\-−])\\s*${MONEY_PATTERN}`, 'g')
  const matches = [...text.matchAll(pattern)]
  const last = matches.at(-1)
  if (!last || last.index === undefined) return null
  return { sign: last[1], value: last[2], index: last.index }
}

function cleanBcaDescription(block: string[], firstRest: string): string {
  const joined = block.join(' ')
  if (/BIAYA\s*ADM/i.test(joined)) return 'Biaya Administrasi'
  if (/TARIKAN\s+ATM/i.test(joined)) {
    const match = joined.match(/TARIKAN\s+ATM(?:\s+\d{2}\/\d{2})?/i)
    return match ? cleanDescription(match[0]) : 'Tarikan ATM'
  }
  if (/KARTU KREDIT/i.test(joined)) return 'Kartu Kredit / Paylater'

  const coded = firstRest.match(/\d{4}\/[A-Z0-9._-]+\/[A-Z0-9._-]+\/(.+)/i)
  if (coded) return cleanDescription(coded[1])

  const continuation = block
    .slice(1)
    .find(
      (line) =>
        !new RegExp(`^${MONEY_PATTERN}\\s+(?:DB|CR)$`, 'i').test(line) &&
        !/^\d{8,}$/.test(line) &&
        !/^(?:TRSF|BI-FAST|TRANSFER)\b/i.test(line) &&
        !/^CATATAN:/i.test(line),
    )

  if (continuation && (!firstRest || /^\d+$/.test(firstRest) || firstRest.length < 12)) {
    return cleanDescription(continuation)
  }

  return cleanDescription(
    firstRest
      .replace(/\d{4}\/[A-Z0-9._-]+\/[A-Z0-9._-]+\/?/gi, '')
      .replace(/\b\d{10,}\b/g, ''),
  )
}

function parseBcaBlock(
  block: string[],
  fileName: string,
  fallbackYear: number,
): ImportedExpenseDraft | null {
  const first = getDatePrefix(block[0])
  if (!first || isRangeHeader(first.rest)) return null

  const date = parseDate(first.value, fallbackYear)
  if (!date) return null

  const content = [first.rest, ...block.slice(1)].filter(Boolean).join(' ')
  const transaction = content.match(new RegExp(`${MONEY_PATTERN}\\s+(DB|CR)\\b`, 'i'))
  if (!transaction || transaction[2].toUpperCase() !== 'DB') return null

  const nominal = parseMoney(transaction[1])
  if (!nominal) return null

  return createDraft(
    'BCA',
    fileName,
    date,
    cleanBcaDescription(block, first.rest),
    nominal,
    block.join(' '),
    0.98,
  )
}

function parseJeniusBlock(
  block: string[],
  fileName: string,
  fallbackYear: number,
): ImportedExpenseDraft | null {
  const first = getDatePrefix(block[0])
  if (!first || isRangeHeader(first.rest)) return null

  const date = parseDate(first.value, fallbackYear)
  if (!date) return null

  const joined = block.join('\n')
  if (/\|\s*Incoming\b/i.test(joined) || /(^|\n)\+\s*\d/.test(joined)) return null

  const amountMatch =
    joined.match(new RegExp(`(^|\\n)([+\\-−])\\s*${MONEY_PATTERN}\\s*$`, 'm')) ??
    first.rest.match(new RegExp(`([+\\-−])\\s*${MONEY_PATTERN}\\b`))
  const sign = amountMatch?.[2] ?? amountMatch?.[1]
  if (!sign || sign === '+') return null

  const nominal = parseMoney(amountMatch?.[3] ?? amountMatch?.[2] ?? '')
  if (!nominal) return null

  const categoryLabel = joined.match(/\|\s*([A-Za-z][A-Za-z &]+)\s*$/m)?.[1]?.trim().toLowerCase()
  const mappedCategory = categoryLabel ? JENIUS_CATEGORY_MAP[categoryLabel] : undefined

  const usefulLines = block
    .slice(1)
    .map((line) => line.trim())
    .filter(
      (line) =>
        !TIME_PATTERN.test(line) &&
        !new RegExp(`^[+\\-−]\\s*${MONEY_PATTERN}$`).test(line) &&
        !/^\d{8,}[@A-Z0-9]+\s*\|/i.test(line) &&
        !/^(?:incoming|outgoing) transfer$/i.test(line) &&
        !/^(?:fee payment|qr payment|loan|bank charge|gopay bank transfer)$/i.test(line) &&
        !/^payment with jenius pay$/i.test(line) &&
        !/^pre_/i.test(line),
    )

  let description = usefulLines[0] || first.rest.replace(TIME_PATTERN, '')
  const nextLine = usefulLines[1] ?? ''
  if (/^B[X*]+\s+P[X*]+/i.test(description) && /gopay/i.test(nextLine)) {
    description = 'GOPAY Top up'
  } else if (/gopay/i.test(nextLine) && description.length < 8) {
    description = nextLine
  }

  const confidence = /bagas pratama|pindah saldo/i.test(joined) ? 0.7 : 0.98

  return createDraft(
    'Jenius',
    fileName,
    date,
    description,
    nominal,
    block.join(' '),
    confidence,
    mappedCategory,
  )
}

function parseOutgoingBlock(
  block: string[],
  platform: StatementPlatform,
  fileName: string,
  fallbackYear: number,
): ImportedExpenseDraft | null {
  const first = getDatePrefix(block[0])
  if (!first || isRangeHeader(first.rest)) return null

  const date = parseDate(first.value, fallbackYear)
  if (!date) return null

  const joined = block.join(' ')
  if (
    /\b(?:incoming|credit|kredit|uang masuk|dana masuk|refund|cashback|terima dari|received)\b/i.test(
      joined,
    )
  ) {
    return null
  }

  const minus = findAmount(joined, new RegExp(`([-−])\\s*${MONEY_PATTERN}`, 'g'))
  const debit = joined.match(new RegExp(`${MONEY_PATTERN}\\s+(?:DB|D|DEBIT|KELUAR)\\b`, 'i'))
  const markedOutgoing =
    /\b(?:outgoing|debit|pembayaran|bayar|transfer ke|kirim uang|purchase|uang keluar|gojek|gofood|gotagihan|paylater)\b/i.test(
      joined,
    )
  const fallbackAmount = markedOutgoing || platform === 'Gopay' || platform === 'Jago'
    ? [...joined.matchAll(new RegExp(MONEY_PATTERN, 'gi'))].at(-1)
    : undefined

  const amountValue = minus?.value ?? debit?.[1] ?? fallbackAmount?.[1]
  const nominal = amountValue ? parseMoney(amountValue) : 0
  if (!nominal) return null

  const description = cleanDescription(
    (minus
      ? joined.slice(0, minus.index)
      : first.rest || block.slice(1).join(' ')
    )
      .replace(DATE_PREFIX, '')
      .replace(new RegExp(MONEY_PATTERN, 'gi'), ' ')
            .replace(/\b(?:uang keluar|outgoing|debit|keluar|idr)\b/gi, ' ')
            .replace(/\b\d{1,2}[:.]\d{2}(?:[:.]\d{2})?\b/g, ' '),
  )

  return createDraft(
    platform,
    fileName,
    date,
    description,
    nominal,
    joined,
    minus || debit ? 0.86 : 0.68,
  )
}

function parseBlocks(
  text: string,
  platform: StatementPlatform,
  fileName: string,
): ImportedExpenseDraft[] {
  const fallbackYear = inferYear(fileName)
  const lines = normalizeLines(text)
  const drafts: ImportedExpenseDraft[] = []

  for (let index = 0; index < lines.length; index++) {
    const prefix = getDatePrefix(lines[index])
    if (!prefix || isRangeHeader(prefix.rest)) continue

    const stopOnAmount =
      platform === 'BCA'
        ? (line: string) => new RegExp(`${MONEY_PATTERN}\\s+(?:DB|CR)\\s*$`, 'i').test(line)
        : platform === 'Jenius'
          ? (line: string) => new RegExp(`^[+\\-−]\\s*${MONEY_PATTERN}$`).test(line)
          : (line: string) => /[+\-−]\s*(?:Rp\.?\s*)?\d/.test(line)

    const block = collectBlock(lines, index, stopOnAmount)
    const parsed =
      platform === 'BCA'
        ? parseBcaBlock(block, fileName, fallbackYear)
        : platform === 'Jenius'
          ? parseJeniusBlock(block, fileName, fallbackYear)
          : parseOutgoingBlock(block, platform, fileName, fallbackYear)

    if (parsed) drafts.push(parsed)
    index += Math.max(block.length - 1, 0)
  }

  return drafts
}

export function expenseDraftKey(item: {
  tanggal: Date
  platform: string
  keterangan: string
  nominal: number
  rawText?: string
}): string {
  return [
    toLocalDateKey(item.tanggal),
    item.platform.trim().toLowerCase(),
    item.keterangan.trim().toLowerCase().replace(/\s+/g, ' '),
    item.nominal,
    extractTransactionId(item.rawText ?? ''),
  ].join('|')
}

export function parseStatementText(
  text: string,
  platform: StatementPlatform,
  fileName: string,
): ImportedExpenseDraft[] {
  const parsed = parseBlocks(text, platform, fileName)
  const unique = new Map<string, ImportedExpenseDraft>()

  for (const item of parsed) {
    const key = expenseDraftKey(item)
    if (!unique.has(key)) unique.set(key, item)
  }

  return [...unique.values()]
}
