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

function doGet(e) {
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
      default:
        return jsonResponse_({ success: false, error: 'Unknown action' })
    }
  } catch (error) {
    return jsonResponse_({ success: false, error: String(error) })
  }
}

function getColumnMap_(sheet) {
  const lastCol = sheet.getLastColumn()
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0]
  const map = {
    tanggal: 0,
    platform: 1,
    kategori: 2,
    keterangan: 3,
    nominal: 4,
    kategoriJajan: null,
    lastCol: lastCol,
  }

  headers.forEach(function (header, index) {
    var label = String(header || '')
      .trim()
      .toLowerCase()

    if (label === 'tanggal') map.tanggal = index
    if (label === 'platform') map.platform = index
    if (label === 'kategori') map.kategori = index
    if (label === 'keterangan') map.keterangan = index
    if (label === 'kategori jajan') map.kategoriJajan = index
    if (label.indexOf('nominal') === 0) map.nominal = index
  })

  return map
}

function getExpenses_(sheetName) {
  const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(sheetName)
  if (!sheet) throw new Error('Sheet not found: ' + sheetName)

  const lastRow = sheet.getLastRow()
  if (lastRow < 2) return []

  const columns = getColumnMap_(sheet)
  const values = sheet.getRange(2, 1, lastRow - 1, columns.lastCol).getValues()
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
      id: sheetName + '-' + (index + 2),
      rowIndex: index + 2,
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
  row[columns.nominal] = data.nominal

  if (columns.kategoriJajan !== null) {
    row[columns.kategoriJajan] = data.kategoriJajan || ''
  }

  return { date: date, row: row }
}

function createExpense_(sheetName, data) {
  const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(sheetName)
  if (!sheet) throw new Error('Sheet not found: ' + sheetName)

  const columns = getColumnMap_(sheet)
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

  const columns = getColumnMap_(sheet)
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

function parseNominal_(value) {
  if (typeof value === 'number') return value
  return Number(String(value).replace(/[^\d.-]/g, '')) || 0
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  )
}
