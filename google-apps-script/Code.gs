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
    const { action, sheet, rowIndex, data } = payload

    switch (action) {
      case 'create':
        return jsonResponse_({ success: true, data: createExpense_(sheet, data) })
      case 'update':
        return jsonResponse_({ success: true, data: updateExpense_(sheet, rowIndex, data) })
      case 'delete':
        return jsonResponse_({ success: true, data: deleteExpense_(sheet, rowIndex) })
      case 'createSheet':
        return jsonResponse_({
          success: true,
          data: createSheet_(sheet, payload.templateSheet),
        })
      default:
        return jsonResponse_({ success: false, error: 'Unknown action' })
    }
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

function createExpense_(sheetName, data) {
  const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(sheetName)
  if (!sheet) throw new Error('Sheet not found: ' + sheetName)

  const columns = getColumnMap_(sheet, sheetName)
  const built = buildRowValues_(columns, data)
  sheet.appendRow(built.row)

  const rowIndex = sheet.getLastRow()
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
  const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(sheetName)
  if (!sheet) throw new Error('Sheet not found: ' + sheetName)

  sheet.deleteRow(rowIndex)
  return { rowIndex: rowIndex }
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

function parseNominal_(value) {
  if (typeof value === 'number') return value
  return Number(String(value).replace(/[^\d.-]/g, '')) || 0
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  )
}
