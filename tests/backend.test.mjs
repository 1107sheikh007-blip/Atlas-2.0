import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendPath = path.resolve(__dirname, '..', 'backend', 'GoogleAppsScript_Backend.js');

function createMockSpreadsheetHarness() {
  const sheets = new Map();
  const propsStore = new Map([['ATLAS_AUTH_SECRET', 'unit-test-hmac-secret-2026']]);

  class MockRange {
    constructor(sheet, r, c, numRows, numCols) {
      this.sheet = sheet;
      this.r = r;
      this.c = c;
      this.numRows = numRows;
      this.numCols = numCols;
    }
    getValues() {
      const out = [];
      for (let i = 0; i < this.numRows; i++) {
        const rowArr = this.sheet._rows[this.r - 1 + i] || [];
        const slice = [];
        for (let j = 0; j < this.numCols; j++) {
          slice.push(rowArr[this.c - 1 + j] !== undefined ? rowArr[this.c - 1 + j] : '');
        }
        out.push(slice);
      }
      return out;
    }
    setValues(values) {
      for (let i = 0; i < values.length; i++) {
        const rowIdx = this.r - 1 + i;
        while (this.sheet._rows.length <= rowIdx) this.sheet._rows.push([]);
        for (let j = 0; j < values[i].length; j++) {
          this.sheet._rows[rowIdx][this.c - 1 + j] = values[i][j];
        }
      }
      return this;
    }
    setFontWeight() { return this; }
    setFontSize() { return this; }
    setWrap() { return this; }
    setBackground() { return this; }
    setFontColor() { return this; }
    setHorizontalAlignment() { return this; }
    setVerticalAlignment() { return this; }
    setBorder() { return this; }
    setNumberFormat() { return this; }
  }

  class MockSheet {
    constructor(name) {
      this.name = name;
      this._rows = [];
    }
    getName() { return this.name; }
    getLastRow() { return this._rows.length; }
    getLastColumn() {
      return this._rows.reduce((max, row) => Math.max(max, row.length), 0);
    }
    getRange(r, c, numRows = 1, numCols = 1) {
      return new MockRange(this, r, c, numRows, numCols);
    }
    getDataRange() {
      return new MockRange(this, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn()));
    }
    appendRow(arr) {
      this._rows.push([...arr]);
      return this;
    }
    deleteRow(rowIndex1Based) {
      this._rows.splice(rowIndex1Based - 1, 1);
    }
    clearContents() {
      this._rows = [];
    }
    setFrozenRows() { return this; }
    setFrozenColumns() { return this; }
    setColumnWidth() { return this; }
    setRowHeight() { return this; }
    autoResizeColumns() { return this; }
  }

  const ss = {
    getSheetByName(name) {
      return sheets.get(name) || null;
    },
    insertSheet(name) {
      const sh = new MockSheet(name);
      sheets.set(name, sh);
      return sh;
    },
    getSheets() {
      return Array.from(sheets.values());
    }
  };

  const sandbox = {
    console,
    Buffer,
    Date,
    Math,
    JSON,
    String,
    Number,
    Boolean,
    Array,
    Object,
    RegExp,
    Error,
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ss
    },
    Utilities: {
      formatDate(date, _tz, fmt) {
        const d = date instanceof Date ? date : new Date(date);
        const pad = n => String(n).padStart(2, '0');
        const y = d.getFullYear();
        const m = pad(d.getMonth() + 1);
        const day = pad(d.getDate());
        const hh = pad(d.getHours());
        const mi = pad(d.getMinutes());
        const ssStr = pad(d.getSeconds());
        if (fmt === 'yyyy-MM-dd') return `${y}-${m}-${day}`;
        return `${y}-${m}-${day}T${hh}:${mi}:${ssStr}.000+05:30`;
      },
      base64EncodeWebSafe: str => Buffer.from(String(str), 'utf8').toString('base64url'),
      base64DecodeWebSafe: str => Buffer.from(String(str), 'base64url'),
      newBlob: bytes => ({ getDataAsString: () => Buffer.from(bytes).toString('utf8') })
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: k => propsStore.get(k) || '',
        setProperty: (k, v) => propsStore.set(k, String(v))
      })
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput(text) {
        return {
          _text: text,
          setMimeType() { return this; },
          getContent() { return this._text; }
        };
      }
    },
    Session: {
      getScriptTimeZone: () => 'Asia/Kolkata'
    },
    LockService: {
      getScriptLock: () => ({
        tryLock: () => true,
        waitLock: () => {},
        releaseLock: () => {}
      })
    },
    Logger: {
      log: () => {}
    }
  };

  vm.createContext(sandbox);
  const code = fs.readFileSync(backendPath, 'utf8');
  vm.runInContext(code, sandbox, { filename: 'GoogleAppsScript_Backend.js' });
  sandbox.initializeAllAtlasSheets();
  return { sandbox, ss };
}

test('backend: staff auth token issuance, verification & password redaction', () => {
  const { sandbox, ss } = createMockSpreadsheetHarness();

  const badAuth = sandbox.authenticateStaff_(ss, 'admin', 'wrong-password');
  assert.equal(badAuth.success, false);

  const okAuth = sandbox.authenticateStaff_(ss, 'admin', 'MOSH@97');
  assert.equal(okAuth.success, true);
  assert.ok(okAuth.token);
  assert.equal(okAuth.user.role, 'SUPER_ADMIN');

  const decoded = sandbox.verifyAuthToken_(okAuth.token);
  assert.equal(decoded.role, 'SUPER_ADMIN');
  assert.equal(sandbox.verifyAuthToken_(okAuth.token + 'tampered'), null);

  // Add custom staff with password & confirm plaintext password is NOT leaked by fetchStaffFromSheet
  sandbox.upsertStaffRecord(ss, {
    id: 'emp-test-1',
    name: 'Test Receptionist',
    role: 'Receptionist',
    assignedCenterId: 'cnt-01',
    phone: '9876543210',
    email: 'rec@atlas.in',
    username: 'testrec',
    password: 'SecretPass#99',
    status: 'Active'
  });

  const staffAuthFail = sandbox.authenticateStaff_(ss, 'testrec', 'Atlas@123');
  assert.equal(staffAuthFail.success, false);
  const staffAuthOk = sandbox.authenticateStaff_(ss, 'testrec', 'SecretPass#99');
  assert.equal(staffAuthOk.success, true);
  assert.equal(staffAuthOk.user.role, 'RECEPTIONIST');

  const staffSheet = ss.getSheetByName('Staff_Employees_Master');
  const redactedStaff = sandbox.fetchStaffFromSheet(staffSheet);
  const row = redactedStaff.find(s => s.id === 'emp-test-1');
  assert.ok(row);
  assert.equal(row.password, '');
  assert.equal(row.hasCustomPassword, true);
});

test('backend: unauthenticated GET_ALL_DATA blocked & PATIENT_LOOKUP requires ID + 10-digit mobile', () => {
  const { sandbox, ss } = createMockSpreadsheetHarness();

  const unauthOut = JSON.parse(
    sandbox.doGet({ parameter: { action: 'GET_ALL_DATA' } }).getContent()
  );
  assert.equal(unauthOut.status, 'ERROR');
  assert.equal(unauthOut.code, 'UNAUTHORIZED');

  const auth = sandbox.authenticateStaff_(ss, 'admin', 'MOSH@97');
  assert.equal(auth.success, true);

  // Seed order with infant 0Y 4M patient & split payment & PCPNDT details through real doPost endpoint
  const orderResp = JSON.parse(
    sandbox.doPost({
      postData: {
        contents: JSON.stringify({
          action: 'CREATE_ORDER',
          token: auth.token,
          centerCode: 'ATL_MAIN',
          order: {
            id: 'ord-001',
            invoiceNumber: 'ATLS261015.00001',
            barcode: 'ATL-BAR-ATLS261015.00001',
            patientId: 'ATL-P-9001',
            patient: {
              id: 'ATL-P-9001',
              name: 'Baby Rohan',
              age: 0,
              ageMonths: 4,
              ageDays: 10,
              ageDisplay: '4M 10D',
              gender: 'Male',
              phone: '9826012345'
            },
            tests: [
              { id: 't1', name: 'Ultrasound Whole Abdomen', category: 'Radiology', price: 1200, sampleType: 'Ultrasound' }
            ],
            subtotal: 1200,
            discountPct: 0,
            discountAmount: 0,
            totalAmount: 1200,
            paidAmount: 1200,
            dueAmount: 0,
            paymentMode: 'Split Payment',
            splitPaymentDetails: { cashAmount: 500, onlineAmount: 700, onlineMode: 'UPI / QR' },
            paymentStatus: 'PAID',
            status: 'VERIFIED',
            pcpndtDetails: { indication: 'Abdominal distension', formFRef: 'F-9001' },
            centerId: 'cnt-01',
            centerCode: 'ATL-MAIN',
            createdAt: '2026-10-15T10:30:00.000+05:30',
            whatsappSent: true
          }
        })
      }
    }).getContent()
  );
  assert.equal(orderResp.status, 'SUCCESS');

  // Wrong mobile fails PATIENT_LOOKUP
  const wrongMobile = sandbox.performPatientLookup_(ss, 'ATL-P-9001', '9800000000');
  assert.equal(wrongMobile.status, 'ERROR');

  // Correct UHID + 10-digit mobile succeeds
  const okLookup = sandbox.performPatientLookup_(ss, 'ATL-P-9001', '9826012345');
  assert.equal(okLookup.status, 'SUCCESS');
  assert.equal(okLookup.patient.age, 0);
  assert.equal(okLookup.orders.length, 1);

  // Order round-trip fidelity
  const roundTripOrders = sandbox.fetchAllOrdersFromSheets(ss);
  assert.equal(roundTripOrders.length, 1);
  const rt = roundTripOrders[0];
  assert.equal(rt.patient.age, 0);
  assert.equal(rt.patient.ageMonths, 4);
  assert.equal(rt.patient.ageDays, 10);
  assert.deepEqual(rt.splitPaymentDetails, { cashAmount: 500, onlineAmount: 700, onlineMode: 'UPI / QR' });
  assert.equal(rt.pcpndtDetails.formFRef, 'F-9001');
  assert.equal(rt.whatsappSent, true);
});

test('backend: tombstones track STAFF/DOCTOR/ROSTER and SYNC_TEST_CATALOG blocks accidental wipe', () => {
  const { sandbox, ss } = createMockSpreadsheetHarness();

  sandbox.recordTombstone(ss, 'STAFF', 'emp-del-1', '', '', 'DELETED', 'Left job', 'Super Admin');
  sandbox.recordTombstone(ss, 'DOCTOR', 'doc-del-1', '', '', 'DELETED', 'Duplicate', 'Super Admin');
  sandbox.recordTombstone(ss, 'DOCTOR_ROSTER', 'rost-del-1', '', '', 'DELETED', 'Retired', 'Super Admin');

  const tombs = sandbox.fetchDeletedTombstones(ss);
  assert.ok(tombs.deletedStaffIds.includes('emp-del-1'));
  assert.ok(tombs.deletedDoctorIds.includes('doc-del-1'));
  assert.ok(tombs.deletedRosterIds.includes('rost-del-1'));

  const catalogSheet = ss.getSheetByName('Master_Test_Catalog');
  const auth = sandbox.authenticateStaff_(ss, 'admin', 'MOSH@97');
  assert.equal(auth.success, true);

  const seedCatalog = JSON.parse(
    sandbox.doPost({
      postData: {
        contents: JSON.stringify({
          action: 'SYNC_TEST_CATALOG',
          token: auth.token,
          tests: [
            { id: 't1', code: 'CBC', name: 'CBC', category: 'Pathology', department: 'Hematology', sampleType: 'Tube (EDTA)', price: 350, tatHours: 4 }
          ]
        })
      }
    }).getContent()
  );
  assert.equal(seedCatalog.status, 'SUCCESS');

  // Sending empty tests array must NOT wipe the sheet
  const wipeAttempt = JSON.parse(
    sandbox.doPost({
      postData: { contents: JSON.stringify({ action: 'SYNC_TEST_CATALOG', token: auth.token, tests: [] }) }
    }).getContent()
  );
  assert.equal(wipeAttempt.status, 'ERROR');
  assert.equal(catalogSheet.getLastRow(), 2);
});

test('backend: AUTHENTICATE_STAFF & PATIENT_LOOKUP do not block when write lock is busy', () => {
  const { sandbox } = createMockSpreadsheetHarness();
  sandbox.LockService = {
    getScriptLock: () => ({
      tryLock: () => false,
      waitLock: () => {},
      releaseLock: () => {}
    })
  };

  const loginRes = JSON.parse(
    sandbox.doPost({
      postData: { contents: JSON.stringify({ action: 'AUTHENTICATE_STAFF', username: 'admin', password: 'MOSH@97' }) }
    }).getContent()
  );
  assert.equal(loginRes.status, 'SUCCESS');
  assert.ok(loginRes.token);

  const lookupRes = JSON.parse(
    sandbox.doPost({
      postData: { contents: JSON.stringify({ action: 'PATIENT_LOOKUP', query: 'BAD', phone: '00000' }) }
    }).getContent()
  );
  assert.notEqual(lookupRes.code, 'LOCK_TIMEOUT');

  const writeRes = JSON.parse(
    sandbox.doPost({
      postData: { contents: JSON.stringify({ action: 'SYNC_TEST_CATALOG', token: loginRes.token, tests: [] }) }
    }).getContent()
  );
  assert.equal(writeRes.code, 'LOCK_TIMEOUT');
});

test('backend: tombstoned duplicate doctor row does not hide active row of same doctor', () => {
  const { sandbox, ss } = createMockSpreadsheetHarness();
  const docSheet = ss.getSheetByName('Referring_Doctors_Master');
  docSheet.appendRow([
    'doc-old-tombstoned',
    'DR. KHURSHID PATEL',
    'General Physician',
    'City Clinic',
    '9876500001',
    'SELF',
    '',
    'APPROVED',
    0,
    0,
    0,
    0
  ]);
  docSheet.appendRow([
    'doc-active-kp',
    'Dr.Khurshid Patel',
    'General Physician',
    'City Clinic',
    '9876500001',
    'SELF',
    '',
    'APPROVED',
    5,
    5000,
    500,
    0
  ]);

  sandbox.recordTombstone(ss, 'DOCTOR', 'doc-old-tombstoned', '', '', 'DELETED', 'Old duplicate row', 'Super Admin');
  const tombs = sandbox.fetchDeletedTombstones(ss);
  const doctors = sandbox.fetchDoctorsFromSheet(docSheet, tombs.deletedDoctorSet);

  const kp = doctors.find(d => d.id === 'doc-active-kp');
  assert.ok(kp, 'Active doctor row must remain visible when older duplicate row ID is tombstoned');
  assert.equal(doctors.filter(d => d.name.toLowerCase().includes('khurshid')).length, 1);
});
