import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const rows = [];
const sheet = {
  getLastRow: () => rows.length,
  getMaxRows: () => 1000,
  setFrozenRows() {},
  setColumnWidth() {},
  getRange(row, column, height = 1, width = 1) {
    return {
      getValues: () => Array.from({ length: height }, (_, i) =>
        Array.from({ length: width }, (_, j) => rows[row - 1 + i]?.[column - 1 + j] ?? '')),
      setValues(values) {
        values.forEach((value, index) => { rows[row - 1 + index] = [...value]; });
        return this;
      },
      setFontWeight() { return this; },
      setBackground() { return this; },
      setFontColor() { return this; },
      setNumberFormat() { return this; }
    };
  }
};
let initialised = false;
const book = {
  getSheetByName: name => name === 'Fill-ups' && initialised ? sheet : null,
  insertSheet(name) { assert.equal(name, 'Fill-ups'); initialised = true; return sheet; },
  getId: () => 'test',
  getSpreadsheetTimeZone: () => 'Asia/Kolkata'
};
const properties = new Map();
let locked = false;
const context = vm.createContext({
  SpreadsheetApp: {
    getActiveSpreadsheet: () => book,
    openById: id => id === 'test' ? book : null,
    flush: () => assert.equal(locked, true)
  },
  PropertiesService: { getScriptProperties: () => ({
    setProperty: (key, value) => properties.set(key, value),
    getProperty: key => properties.get(key)
  }) },
  LockService: { getScriptLock: () => ({
    waitLock: () => { assert.equal(locked, false); locked = true; },
    releaseLock: () => { assert.equal(locked, true); locked = false; }
  }) }
});
vm.runInContext(await readFile('outputs/Code.gs', 'utf8'), context);
context.setup();
context.setup();
assert.equal(rows.length, 1);
const read = vehicle => context.getLastFill(vehicle);
assert.equal(read('dzire').previous, null);
assert.equal(read('dzire').averageMileage, null);
const entry = (vehicle, date, odo, litres, id, comments = '') => ({
  vehicle, date, odo: String(odo), litres: String(litres),
  id: '00000000-0000-4000-8000-' + String(id).padStart(12, '0'),
  comments,
  confirmedPrevious: false,
  previous: read(vehicle).previous
});
const confirm = fill => ({ ...fill, confirmedPrevious: true });
const save = fill => context.saveFill(fill);
assert.equal(save(entry('dzire', '2026-11-13', 24000, 25, 1)).mileage, null);
assert.equal(save(entry('classic', '2026-11-15', 0, 10, 2)).mileage, null);
assert.equal(read('dzire').previous.litres, 25);
const confirmed = confirm(entry('dzire', '2026-11-14', 24420, 30, 3, '=1+1'));
assert.equal(save(confirmed).mileage, 14);
assert.equal(save(confirmed).distance, 420);
assert.equal(read('dzire').averageMileage, 14);
assert.equal(rows.length, 4);
assert.equal(rows[3][4], "'=1+1");
const fromOtherDevice = confirm(entry('dzire', '2026-11-15', 25000, 12, 6));
const skipped = save(entry('dzire', '2026-11-15', 24600, 10, 4));
assert.equal(skipped.mileage, null);
assert.equal(skipped.summary.averageMileage, 14);
assert.equal(skipped.summary.sampleCount, 1);
assert.equal(skipped.summary.previous.odo, 24600);
assert.equal(rows[4][6], '');
const stale = save(fromOtherDevice);
assert.equal(stale.needsConfirmation, true);
assert.equal(stale.summary.previous.odo, 24600);
assert.equal(rows.length, 5);
const next = save(confirm(entry('dzire', '2026-11-15', 24960, 12, 5)));
assert.equal(next.mileage, 30);
assert.equal(next.summary.averageMileage, 22);
assert.equal(next.summary.sampleCount, 2);
assert.equal(read('classic').previous.odo, 0);
assert.equal(read('classic').averageMileage, null);
assert.throws(() => save(entry('dzire', '2026-11-14', 25000, 10, 7)), /date on or after/);
assert.throws(() => save(entry('dzire', '2026-11-15', 24400, 10, 7)), /must be greater/);
assert.throws(() => save(entry('dzire', '2026-02-30', 25000, 10, 7)), /valid fuelling date/);
assert.throws(() => save(entry('dzire', '2026-11-15', 25000, 0, 7)), /litres greater/);
assert.equal(rows.length, 6);
assert.equal(locked, false);
rows.push(['Royal Enfield Classic 350 Stealth Black (2026)', '2026-11-15', 350, 10, '', 350, 35, 'legacy']);
assert.equal(read('classic').averageMileage, 35);
assert.equal(read('classic').sampleCount, 1);
assert.equal(read('dzire').averageMileage, 22);
console.log('Sheet setup, existing and confirmed mileage, unconfirmed baselines, retries, two vehicles and concurrency checks passed');
