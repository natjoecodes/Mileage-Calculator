const TAB = 'Fill-ups';
const HEADERS = [
  'Vehicle', 'Fuelling date', 'Odometer (km)', 'Fuel (L)', 'Comments',
  'Distance (km)', 'Mileage (km/L)', 'Entry ID'
];
const VEHICLES = {
  dzire: 'Maruti Suzuki Swift Dzire ZDI (2012)',
  classic: 'Royal Enfield Classic 350 Stealth Black (2026)'
};

// Run once from the Apps Script editor opened from your Google Sheet.
function setup() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  if (!book) throw new Error('Open Apps Script from Extensions in your Google Sheet.');
  const sheet = book.getSheetByName(TAB) || book.insertSheet(TAB);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS])
      .setFontWeight('bold').setBackground('#243c30').setFontColor('#ffffff');
    sheet.setFrozenRows(1);
    sheet.setColumnWidth(1, 310);
    sheet.setColumnWidth(5, 240);
  }
  validateHeaders_(sheet);
  PropertiesService.getScriptProperties().setProperty('SHEET_ID', book.getId());
}

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index').setTitle('Mileage Calculator')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function getLastFill(vehicle) {
  const name = vehicleName_(vehicle);
  const { sheet, zone } = openLog_();
  return logSummary_(readRows_(sheet), name, zone);
}

function getFuelLog() {
  const { sheet, zone } = openLog_();
  const vehicles = Object.values(VEHICLES);
  return readRows_(sheet).reverse()
    .filter(row => vehicles.includes(row[0]))
    .map(([vehicle, rawDate, odo, litres, comments, , mileage]) => {
      const date = sheetDate_(rawDate, zone);
      return {
        vehicle,
        date: isDate_(date) ? date : null,
        odo: typeof odo === 'number' && Number.isFinite(odo) ? odo : null,
        litres: positiveNumber_(litres) ? litres : null,
        comments: String(comments ?? ''),
        mileage: positiveNumber_(mileage) ? mileage : null
      };
    })
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

function saveFill(entry) {
  const name = vehicleName_(entry.vehicle);
  const date = entry.date;
  const odo = Number(entry.odo);
  const litres = Number(entry.litres);
  const comments = typeof entry.comments === 'string' ? entry.comments.trim() : '';
  const id = entry.id;
  if (!isDate_(date)) throw new Error('Enter a valid fuelling date.');
  if (!entry.odo || !Number.isFinite(odo) || odo < 0) {
    throw new Error('Enter a valid odometer reading.');
  }
  if (!Number.isFinite(litres) || litres <= 0) throw new Error('Enter litres greater than zero.');
  if (comments.length > 500) throw new Error('Keep comments to 500 characters.');
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) {
    throw new Error('Refresh the app and try again.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const { sheet, zone } = openLog_();
    const rows = readRows_(sheet);
    const existing = rows.find(row => row[0] === name && row[7] === id);
    if (existing) return fillResult_(existing, rows, name, zone);

    const summary = logSummary_(rows, name, zone);
    const previous = summary.previous;
    const confirmed = entry.confirmedPrevious === true;
    if (confirmed && !sameFill_(previous, entry.previous)) {
      return { needsConfirmation: true, summary };
    }
    if (previous && date < previous.date) {
      throw new Error('Choose a date on or after the previous fill-up (' + previous.date + ').');
    }
    if (previous && odo <= previous.odo) {
      throw new Error('Odometer must be greater than the previous reading (' + previous.odo + ' km).');
    }

    const distance = confirmed ? Math.round((odo - previous.odo) * 1000) / 1000 : '';
    const mileage = confirmed ? distance / litres : '';
    if (confirmed && (distance <= 0 || !Number.isFinite(mileage) || mileage <= 0)) {
      throw new Error('Check the odometer and litres before trying again.');
    }
    // Escape text that spreadsheet software could interpret as a formula.
    const safeComments = /^[=+@'-]/.test(comments) ? "'" + comments : comments;
    const values = [name, date, odo, litres, safeComments, distance, mileage, id];
    const rowNumber = sheet.getLastRow() + 1;
    if (rowNumber > sheet.getMaxRows()) sheet.insertRowAfter(sheet.getMaxRows());
    sheet.getRange(rowNumber, 2).setNumberFormat('@');
    sheet.getRange(rowNumber, 7).setNumberFormat('0.0');
    sheet.getRange(rowNumber, 1, 1, HEADERS.length).setValues([values]);
    SpreadsheetApp.flush();
    return fillResult_(values, [...rows, values], name, zone);
  } finally {
    lock.releaseLock();
  }
}

function vehicleName_(key) {
  if (!Object.prototype.hasOwnProperty.call(VEHICLES, key)) {
    throw new Error('Select one of your two vehicles.');
  }
  return VEHICLES[key];
}

function openLog_() {
  const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (!id) throw new Error('Run setup from the Apps Script editor to connect your Google Sheet.');
  const book = SpreadsheetApp.openById(id);
  const sheet = book.getSheetByName(TAB);
  if (!sheet) throw new Error('Restore the Fill-ups tab or run setup to create it.');
  validateHeaders_(sheet);
  return { sheet, zone: book.getSpreadsheetTimeZone() };
}

function validateHeaders_(sheet) {
  const actual = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
  if (HEADERS.some((header, index) => actual[index] !== header)) {
    throw new Error('The Fill-ups tab has different column headings. Restore the original header row.');
  }
}

function readRows_(sheet) {
  const rowCount = sheet.getLastRow() - 1;
  return rowCount > 0 ? sheet.getRange(2, 1, rowCount, HEADERS.length).getValues() : [];
}

function logSummary_(rows, name, zone) {
  let previous = null;
  let averageMileage = 0;
  let sampleCount = 0;
  for (const [vehicle, rawDate, odo, litres, , , mileage] of rows) {
    if (vehicle !== name) continue;
    const date = sheetDate_(rawDate, zone);
    if (!isDate_(date) || typeof odo !== 'number' || !Number.isFinite(odo) || odo < 0) {
      throw new Error('Check the dates and odometers for this vehicle in the Fill-ups tab.');
    }
    if (!previous || date > previous.date || (date === previous.date && odo > previous.odo)) {
      previous = {
        date,
        odo,
        litres: positiveNumber_(litres) ? litres : null,
        mileage: positiveNumber_(mileage) ? mileage : null
      };
    }
    if (positiveNumber_(mileage)) {
      sampleCount++;
      averageMileage += (mileage - averageMileage) / sampleCount;
    }
  }
  return { previous, averageMileage: sampleCount ? averageMileage : null, sampleCount };
}

function sheetDate_(value, zone) {
  return value instanceof Date ? Utilities.formatDate(value, zone, 'yyyy-MM-dd') : value;
}

function positiveNumber_(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function sameFill_(previous, expected) {
  return previous && expected && previous.date === expected.date &&
    previous.odo === expected.odo && previous.litres === expected.litres;
}

function isDate_(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function fillResult_(row, rows, name, zone) {
  return {
    distance: row[5] === '' ? null : row[5],
    mileage: row[6] === '' ? null : row[6],
    summary: logSummary_(rows, name, zone)
  };
}
