/**
 * Google Apps Script for Daily Finance Tracker
 *
 * Setup:
 * 1. Open your Google Sheet → Extensions → Apps Script
 * 2. Paste this entire file, save
 * 3. Deploy → New deployment → Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 4. Copy the Web App URL to VITE_APPS_SCRIPT_URL in .env
 */

const SPREADSHEET_ID = '1IQ8Lk_9jafEvK6zJVyq1aFWoHM7e3xjzqIQxkZybW0Y'

/** Nov–Des 2025: Nominal di kolom E. Jan 2026+: Kategori Jajan di E, Nominal di F. */
const LEGACY_SHEETS = ['November', 'Desember']

function doGet(e) {
  const action = e.parameter.action

  if (action === 'listSheets') {
    return jsonResponse_({ success: true, data: listSheets_() })
  }

  const sheetName = e.parameter.sheet || 'Juni 2026'
  const expenses = getExpenses_(sheetName)
  return jsonResponse_({ success: true, data: expenses })
}

function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents)
    const requestId = payload.requestId

    if (requestId) {
      var cache = CacheService.getScriptCache()
      var cacheKey = 'req_' + requestId
      var cached = cache.get(cacheKey)
      if (cached) {
        return jsonResponse_(JSON.parse(cached))
      }
    }

    var result
    switch (payload.action) {
      case 'create':
        result = { success: true, data: createExpense_(payload.sheet, payload.data) }
        break
      case 'batchCreate':
        result = {
          success: true,
          data: createExpensesBatch_(payload.sheet, payload.items),
        }
        break
      case 'update':
        result = {
          success: true,
          data: updateExpense_(payload.sheet, payload.rowIndex, payload.data),
        }
        break
      case 'delete':
        result = { success: true, data: deleteExpense_(payload.sheet, payload.rowIndex) }
        break
      case 'createSheet':
        result = {
          success: true,
          data: createSheet_(payload.sheet, payload.templateSheet),
        }
        break
      case 'fetchDrive':
        result = { success: true, data: fetchDrive_(payload.driveUrl) }
        return jsonResponse_(result)
      default:
        result = { success: false, error: 'Unknown action' }
    }

    if (requestId) {
      CacheService.getScriptCache().put('req_' + requestId, JSON.stringify(result), 600)
    }

    return jsonResponse_(result)
  } catch (error) {
    return jsonResponse_({ success: false, error: String(error) })
  }
}

function isLegacySheet_(sheetName) {
  return LEGACY_SHEETS.indexOf(sheetName) !== -1
}

function normalizeHeader_(header) {
  return String(header || '')
    .trim()
    .toLowerCase()
}

function findHeaderRow_(sheet, lastCol) {
  for (var row = 1; row <= 3; row++) {
    var values = sheet.getRange(row, 1, 1, lastCol).getValues()[0]
    for (var i = 0; i < values.length; i++) {
      if (normalizeHeader_(values[i]) === 'tanggal') return row
    }
  }
  return 1
}

function getColumnMap_(sheet, sheetName) {
  var isLegacy = isLegacySheet_(sheetName)
  var minCol = isLegacy ? 5 : 6
  var lastCol = Math.max(sheet.getLastColumn(), minCol)
  var headerRow = findHeaderRow_(sheet, lastCol)
  var headers = sheet.getRange(headerRow, 1, 1, lastCol).getValues()[0]

  var map = {
    headerRow: headerRow,
    tanggal: 0,
    platform: 1,
    kategori: 2,
    keterangan: 3,
    nominal: isLegacy ? 4 : 5,
    kategoriJajan: isLegacy ? null : 4,
    lastCol: lastCol,
  }

  var foundNominal = false
  var foundKategoriJajan = false

  headers.forEach(function (header, index) {
    var label = normalizeHeader_(header)

    if (label === 'tanggal') map.tanggal = index
    if (label === 'platform') map.platform = index
    if (label === 'kategori') map.kategori = index
    if (label === 'keterangan') map.keterangan = index
    if (label === 'kategori jajan') {
      map.kategoriJajan = index
      foundKategoriJajan = true
    }
    if (label.indexOf('nominal') !== -1) {
      map.nominal = index
      foundNominal = true
    }
  })

  if (!isLegacy) {
    if (!foundKategoriJajan) map.kategoriJajan = 4
    if (!foundNominal) map.nominal = 5
  } else {
    map.kategoriJajan = null
    if (!foundNominal) map.nominal = 4
  }

  return map
}

function getExpenses_(sheetName) {
  const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(sheetName)
  if (!sheet) throw new Error('Sheet not found: ' + sheetName)

  const lastRow = sheet.getLastRow()
  const columns = getColumnMap_(sheet, sheetName)
  const dataStartRow = columns.headerRow + 1

  if (lastRow < dataStartRow) return []

  const values = sheet
    .getRange(dataStartRow, 1, lastRow - dataStartRow + 1, columns.lastCol)
    .getValues()
  const expenses = []

  values.forEach(function (row, index) {
    const tanggal = row[columns.tanggal]
    const platform = row[columns.platform]
    const kategori = row[columns.kategori]
    const keterangan = row[columns.keterangan]
    const nominal = row[columns.nominal]
    const kategoriJajan =
      columns.kategoriJajan !== null ? row[columns.kategoriJajan] : ''

    if (!tanggal && !platform && !kategori && !keterangan && !nominal) return

    expenses.push({
      id: sheetName + '-' + (index + dataStartRow),
      rowIndex: index + dataStartRow,
      tanggal: tanggal instanceof Date ? tanggal.toISOString() : String(tanggal),
      platform: String(platform || ''),
      kategori: String(kategori || ''),
      keterangan: String(keterangan || ''),
      kategoriJajan: kategoriJajan ? String(kategoriJajan) : '',
      nominal: typeof nominal === 'number' ? nominal : parseNominal_(nominal),
    })
  })

  return expenses
}

function buildRowValues_(columns, data) {
  const row = new Array(columns.lastCol).fill('')
  const date = new Date(data.tanggal)

  row[columns.tanggal] = date
  row[columns.platform] = data.platform
  row[columns.kategori] = data.kategori
  row[columns.keterangan] = data.keterangan

  if (columns.kategoriJajan !== null) {
    row[columns.kategoriJajan] = data.kategoriJajan || ''
  }

  row[columns.nominal] = data.nominal

  return { date: date, row: row }
}

function withScriptLock_(callback) {
  var lock = LockService.getScriptLock()
  lock.waitLock(10000)
  try {
    return callback()
  } finally {
    lock.releaseLock()
  }
}

function normalizeDateValue_(value) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, Session.getScriptTimeZone(), 'yyyy-MM-dd')
  }

  var parsed = new Date(value)
  if (!isNaN(parsed.getTime())) {
    return Utilities.formatDate(parsed, Session.getScriptTimeZone(), 'yyyy-MM-dd')
  }

  return String(value ?? '').trim()
}

function expenseFingerprintFromData_(data) {
  return [
    normalizeDateValue_(new Date(data.tanggal)),
    String(data.platform ?? '').trim(),
    String(data.kategori ?? '').trim(),
    String(data.keterangan ?? '').trim(),
    String(data.kategoriJajan ?? '').trim(),
    String(parseNominal_(data.nominal)),
  ].join('|')
}

function expenseFingerprintFromRow_(row, columns) {
  return [
    normalizeDateValue_(row[columns.tanggal]),
    String(row[columns.platform] ?? '').trim(),
    String(row[columns.kategori] ?? '').trim(),
    String(row[columns.keterangan] ?? '').trim(),
    columns.kategoriJajan !== null ? String(row[columns.kategoriJajan] ?? '').trim() : '',
    String(parseNominal_(row[columns.nominal])),
  ].join('|')
}

function normalizeImportText_(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
}

function importFingerprintFromData_(data) {
  return [
    normalizeDateValue_(new Date(data.tanggal)),
    normalizeImportText_(data.platform),
    normalizeImportText_(data.keterangan),
    String(parseNominal_(data.nominal)),
  ].join('|')
}

function importFingerprintFromRow_(row, columns) {
  return [
    normalizeDateValue_(row[columns.tanggal]),
    normalizeImportText_(row[columns.platform]),
    normalizeImportText_(row[columns.keterangan]),
    String(parseNominal_(row[columns.nominal])),
  ].join('|')
}

function findMatchingExpenseRow_(sheet, columns, dataStartRow, fingerprint) {
  var lastRow = sheet.getLastRow()
  if (lastRow < dataStartRow) return null

  var scanFrom = Math.max(dataStartRow, lastRow - 4)
  for (var rowNum = lastRow; rowNum >= scanFrom; rowNum--) {
    var values = sheet.getRange(rowNum, 1, 1, columns.lastCol).getValues()[0]
    if (expenseFingerprintFromRow_(values, columns) === fingerprint) {
      return rowNum
    }
  }

  return null
}

function buildExpenseResponse_(sheetName, rowIndex, data, built) {
  return {
    id: sheetName + '-' + rowIndex,
    rowIndex: rowIndex,
    tanggal: built.date.toISOString(),
    platform: data.platform,
    kategori: data.kategori,
    keterangan: data.keterangan,
    kategoriJajan: data.kategoriJajan || '',
    nominal: data.nominal,
  }
}

function createExpense_(sheetName, data) {
  return withScriptLock_(function () {
    const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(sheetName)
    if (!sheet) throw new Error('Sheet not found: ' + sheetName)

    const columns = getColumnMap_(sheet, sheetName)
    const built = buildRowValues_(columns, data)
    const dataStartRow = columns.headerRow + 1
    const fingerprint = expenseFingerprintFromData_(data)
    const existingRow = findMatchingExpenseRow_(sheet, columns, dataStartRow, fingerprint)

    if (existingRow) {
      return buildExpenseResponse_(sheetName, existingRow, data, built)
    }

    sheet.appendRow(built.row)
    const rowIndex = sheet.getLastRow()
    return buildExpenseResponse_(sheetName, rowIndex, data, built)
  })
}

function createExpensesBatch_(sheetName, items) {
  if (!Array.isArray(items)) throw new Error('Daftar transaksi impor tidak valid')
  if (items.length > 500) throw new Error('Maksimal 500 transaksi per impor')
  if (items.length === 0) return { created: [], skipped: 0 }

  return withScriptLock_(function () {
    const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(sheetName)
    if (!sheet) throw new Error('Sheet not found: ' + sheetName)

    const columns = getColumnMap_(sheet, sheetName)
    const dataStartRow = columns.headerRow + 1
    const lastRow = sheet.getLastRow()
    const fingerprints = new Set()

    if (lastRow >= dataStartRow) {
      const existingRows = sheet
        .getRange(dataStartRow, 1, lastRow - dataStartRow + 1, columns.lastCol)
        .getValues()

      existingRows.forEach(function (row) {
        fingerprints.add(importFingerprintFromRow_(row, columns))
      })
    }

    const rows = []
    const created = []
    var skipped = 0

    items.forEach(function (data) {
      if (!data || !data.tanggal || !data.keterangan || parseNominal_(data.nominal) <= 0) {
        throw new Error('Ada transaksi impor yang belum lengkap')
      }

      const fingerprint = importFingerprintFromData_(data)
      if (fingerprints.has(fingerprint)) {
        skipped++
        return
      }

      fingerprints.add(fingerprint)
      const built = buildRowValues_(columns, data)
      const rowIndex = lastRow + rows.length + 1
      rows.push(built.row)
      created.push(buildExpenseResponse_(sheetName, rowIndex, data, built))
    })

    if (rows.length > 0) {
      sheet.getRange(lastRow + 1, 1, rows.length, columns.lastCol).setValues(rows)
    }

    return { created: created, skipped: skipped }
  })
}

function updateExpense_(sheetName, rowIndex, data) {
  const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(sheetName)
  if (!sheet) throw new Error('Sheet not found: ' + sheetName)

  const columns = getColumnMap_(sheet, sheetName)
  const built = buildRowValues_(columns, data)
  sheet.getRange(rowIndex, 1, 1, columns.lastCol).setValues([built.row])

  return {
    id: sheetName + '-' + rowIndex,
    rowIndex: rowIndex,
    tanggal: built.date.toISOString(),
    platform: data.platform,
    kategori: data.kategori,
    keterangan: data.keterangan,
    kategoriJajan: data.kategoriJajan || '',
    nominal: data.nominal,
  }
}

function deleteExpense_(sheetName, rowIndex) {
  return withScriptLock_(function () {
    const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(sheetName)
    if (!sheet) throw new Error('Sheet not found: ' + sheetName)

    var lastRow = sheet.getLastRow()
    if (rowIndex > lastRow) {
      return { rowIndex: rowIndex }
    }

    sheet.deleteRow(rowIndex)
    return { rowIndex: rowIndex }
  })
}

function listSheets_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID)
  const sheets = ss.getSheets()
  const names = []

  for (var i = 0; i < sheets.length; i++) {
    var name = sheets[i].getName()
    if (name !== 'Summary') names.push(name)
  }

  return names
}

function createSheet_(sheetName, templateSheetName) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID)

  if (ss.getSheetByName(sheetName)) {
    throw new Error('Sheet sudah ada: ' + sheetName)
  }

  var template = templateSheetName ? ss.getSheetByName(templateSheetName) : null
  if (!template) template = ss.getSheetByName('Juni 2026')
  if (!template) {
    var allSheets = ss.getSheets()
    for (var i = 0; i < allSheets.length; i++) {
      if (allSheets[i].getName() !== 'Summary') {
        template = allSheets[i]
        break
      }
    }
  }
  if (!template) throw new Error('Template sheet tidak ditemukan')

  var newSheet = template.copyTo(ss)
  newSheet.setName(sheetName)

  var columns = getColumnMap_(newSheet, sheetName)
  var lastRow = newSheet.getLastRow()
  if (lastRow > columns.headerRow) {
    newSheet.deleteRows(columns.headerRow + 1, lastRow - columns.headerRow)
  }

  var summary = ss.getSheetByName('Summary')
  if (summary) {
    ss.setActiveSheet(newSheet)
    ss.moveActiveSheet(summary.getIndex())
  }

  return { sheetName: sheetName }
}

/**
 * Jalankan sekali dari editor: pilih authorizeDrive → Run.
 * Dialog izin Google Drive dan UrlFetch muncul di sini, bukan saat Deploy.
 */
function authorizeDrive() {
  DriveApp.getRootFolder()
  UrlFetchApp.fetch('https://www.google.com', { muteHttpExceptions: true })
}

var DRIVE_MAX_FILES = 20
var DRIVE_MAX_FILE_BYTES = 15 * 1024 * 1024

function parseDriveUrl_(input) {
  var value = String(input || '').trim()
  if (!value) throw new Error('Link Google Drive kosong')

  var folder = value.match(/\/(?:drive\/(?:u\/\d+\/)?)?folders\/([a-zA-Z0-9_-]+)/i)
  if (folder) return { type: 'folder', id: folder[1] }

  var file = value.match(/\/file\/d\/([a-zA-Z0-9_-]+)/i)
  if (file) return { type: 'file', id: file[1] }

  var queryId = value.match(/[?&]id=([a-zA-Z0-9_-]+)/)
  if (queryId) return { type: 'file', id: queryId[1] }

  if (/^[a-zA-Z0-9_-]{25,}$/.test(value)) return { type: 'file', id: value }

  throw new Error('Link Google Drive tidak dikenali. Gunakan link folder atau file.')
}

function isSupportedDriveFile_(name, mimeType) {
  var lowerName = String(name || '').toLowerCase()
  var mime = String(mimeType || '').toLowerCase()
  if (mime === 'application/pdf' || mime.indexOf('image/') === 0) return true
  return /\.(pdf|png|jpe?g|webp|gif|bmp)$/.test(lowerName)
}

function encodeDriveBlob_(name, blob) {
  var bytes = blob.getBytes()
  if (bytes.length > DRIVE_MAX_FILE_BYTES) {
    throw new Error(name + ': ukuran maksimal 15 MB')
  }

  return {
    name: name,
    mimeType: blob.getContentType() || 'application/octet-stream',
    size: bytes.length,
    contentBase64: Utilities.base64Encode(bytes),
  }
}

function readDriveAppFile_(file) {
  var name = file.getName()
  var mimeType = file.getMimeType()
  if (!isSupportedDriveFile_(name, mimeType)) return null
  return encodeDriveBlob_(name, file.getBlob())
}

function collectFolderFiles_(folder) {
  var items = []
  var files = folder.getFiles()
  while (files.hasNext()) {
    if (items.length >= DRIVE_MAX_FILES) break
    var encoded = readDriveAppFile_(files.next())
    if (encoded) items.push(encoded)
  }
  return items
}

function fetchPublicDriveFile_(id, fallbackName) {
  var url = 'https://drive.google.com/uc?export=download&id=' + encodeURIComponent(id)
  var response = UrlFetchApp.fetch(url, {
    muteHttpExceptions: true,
    followRedirects: true,
  })
  var contentType = String(
    response.getHeaders()['Content-Type'] || response.getHeaders()['content-type'] || '',
  )
  if (response.getResponseCode() !== 200 || contentType.toLowerCase().indexOf('text/html') === 0) {
    throw new Error(
      'Tidak bisa mengunduh file Drive. Pastikan file/folder dibagikan "Anyone with the link".',
    )
  }

  var blob = response.getBlob()
  var name = fallbackName || blob.getName() || 'mutasi.pdf'
  if (!isSupportedDriveFile_(name, blob.getContentType())) {
    throw new Error(name + ': format file tidak didukung')
  }
  return encodeDriveBlob_(name, blob)
}

function listPublicFolderFileIds_(folderId) {
  var url = 'https://drive.google.com/embeddedfolderview?id=' + encodeURIComponent(folderId)
  var html = UrlFetchApp.fetch(url, {
    muteHttpExceptions: true,
    followRedirects: true,
  }).getContentText()
  var ids = []
  var regex = /\/file\/d\/([a-zA-Z0-9_-]+)/g
  var jsonRegex = /"id"\s*:\s*"([a-zA-Z0-9_-]{25,})"/g
  var match
  while ((match = regex.exec(html))) {
    if (match[1] !== folderId && ids.indexOf(match[1]) === -1) ids.push(match[1])
    if (ids.length >= DRIVE_MAX_FILES) return ids
  }
  while ((match = jsonRegex.exec(html))) {
    if (match[1] !== folderId && ids.indexOf(match[1]) === -1) ids.push(match[1])
    if (ids.length >= DRIVE_MAX_FILES) break
  }
  return ids
}

function fetchDrive_(driveUrl) {
  var parsed = parseDriveUrl_(driveUrl)
  var items = []

  try {
    if (parsed.type === 'folder') {
      items = collectFolderFiles_(DriveApp.getFolderById(parsed.id))
    } else {
      try {
        var encoded = readDriveAppFile_(DriveApp.getFileById(parsed.id))
        if (encoded) items = [encoded]
      } catch (fileError) {
        items = collectFolderFiles_(DriveApp.getFolderById(parsed.id))
      }
    }
  } catch (driveError) {
    if (parsed.type === 'folder') {
      var publicIds = listPublicFolderFileIds_(parsed.id)
      if (publicIds.length === 0) {
        throw new Error(
          'Folder Drive tidak bisa dibaca. Bagikan folder ke akun yang menjalankan Apps Script, atau set ke "Anyone with the link".',
        )
      }
      publicIds.forEach(function (id) {
        if (items.length >= DRIVE_MAX_FILES) return
        try {
          items.push(fetchPublicDriveFile_(id, ''))
        } catch (fileError) {
          // Skip files that cannot be downloaded publicly.
        }
      })
    } else {
      items = [fetchPublicDriveFile_(parsed.id, '')]
    }
  }

  if (!items.length) {
    throw new Error('Tidak ada PDF atau gambar mutasi di link Google Drive tersebut')
  }

  items.sort(function (a, b) {
    return String(a.name).localeCompare(String(b.name), 'id')
  })

  return { files: items }
}

function parseNominal_(value) {
  if (typeof value === 'number') return value
  return Number(String(value).replace(/[^\d.-]/g, '')) || 0
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  )
}
