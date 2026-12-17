import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

let server;
let dateUtils;
let entityMatching;
let htmlSanitizer;
let barcodeGenerator;
let pathologyEngine;
let templatesMod;

before(async () => {
  server = await createServer({
    root: rootDir,
    server: { middlewareMode: true },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
    logLevel: 'silent'
  });

  dateUtils = await server.ssrLoadModule('/src/utils/dateUtils.ts');
  entityMatching = await server.ssrLoadModule('/src/utils/entityMatching.ts');
  htmlSanitizer = await server.ssrLoadModule('/src/utils/htmlSanitizer.ts');
  barcodeGenerator = await server.ssrLoadModule('/src/utils/barcodeGenerator.ts');
  pathologyEngine = await server.ssrLoadModule('/src/utils/pathologyEngine.ts');
  templatesMod = await server.ssrLoadModule('/src/data/templates.ts');
});

after(async () => {
  if (server) {
    await server.close();
  }
});

test('dateUtils: timezone-safe normalization, ATLS invoice date & infant 0Y age formatting', () => {
  const utcStamp = '2026-10-08T22:30:00.000Z';
  const expectedLocalDay = dateUtils.getLocalYYYYMMDD(new Date(utcStamp));
  assert.equal(dateUtils.normalizeToYYYYMMDD(utcStamp), expectedLocalDay);

  assert.equal(dateUtils.normalizeToYYYYMMDD('09/10/2026'), '2026-10-09');
  assert.equal(dateUtils.normalizeToYYYYMMDD('ATLS261012.00001'), '2026-10-12');

  assert.equal(dateUtils.formatPatientAgeDisplay({ age: 0, ageMonths: 4, ageDays: 5 }), '4M 5D');
  assert.equal(dateUtils.formatPatientAgeDisplay(0, 4, 5), '4M 5D');
  assert.equal(dateUtils.formatPatientAgeDisplay(0, 0, 12), '12D');
  assert.equal(dateUtils.formatPatientAgeDisplay(34, 0, 0), '34Y');

  const norm = dateUtils.normalizeAgeCalendar('', 22, 0);
  assert.deepEqual(norm, { years: 1, months: 10, days: '' });
});

test('financial splits & commission engine: split payments, cross-channel refunds, 0% protection', () => {
  const split = dateUtils.getOrderPaymentSplit({
    paymentMode: 'Split Payment',
    paidAmount: 3000,
    splitPaymentDetails: { cashAmount: 1000, onlineAmount: 2000, onlineMode: 'UPI / QR' },
    refundAmount: 400,
    refundMode: 'Cash'
  });
  assert.equal(split.cash, 1000);
  assert.equal(split.online, 2000);
  assert.equal(split.refund, 400);
  assert.equal(split.netCash, 600);
  assert.equal(split.netOnline, 2000);
  assert.equal(split.netCollected, 2600);

  const crossChannelRefund = dateUtils.getOrderPaymentSplit({
    paymentMode: 'UPI / QR',
    paidAmount: 1500,
    refundAmount: 300,
    refundMode: 'Cash'
  });
  assert.equal(crossChannelRefund.netCollected, 1200);

  assert.equal(entityMatching.getEffectiveCommissionRate(0, 15), 0);
  assert.equal(entityMatching.getEffectiveCommissionRate(undefined, 0), 0);

  assert.equal(
    entityMatching.calculateOrderCommission(
      {
        totalAmount: 2000,
        refundAmount: 500,
        refundStatus: 'PARTIAL_REFUND'
      },
      10
    ),
    150
  );
  assert.equal(
    entityMatching.calculateOrderCommission(
      {
        totalAmount: 2000,
        refundAmount: 2000,
        refundStatus: 'FULL_REFUND'
      },
      25
    ),
    0
  );
  assert.equal(
    entityMatching.calculateOrderCommission({ totalAmount: 2000, isDeleted: true }, 25),
    0
  );
});

test('templates: modality-safe & gender-aware template routing without placeholder leaks', () => {
  const femaleAbd = templatesMod.findTemplateForTest({
    testName: 'Ultrasound Whole Abdomen',
    category: 'Radiology',
    department: 'Sonography / USG',
    gender: 'Female'
  });
  assert.equal(femaleAbd.id, 'tpl-usg-whole-abdomen-female-1');

  const maleAbd = templatesMod.findTemplateForTest({
    testName: 'Ultrasound Whole Abdomen',
    category: 'Radiology',
    department: 'Sonography / USG',
    gender: 'Male'
  });
  assert.equal(maleAbd.id, 'tpl-usg-wholw-abdomen-male');

  const cbc = templatesMod.findTemplateForTest({
    testName: 'Complete Blood Count (CBC)',
    category: 'Pathology',
    department: 'Hematology',
    gender: 'Female'
  });
  assert.equal(cbc.category, 'Pathology');

  for (const tpl of templatesMod.CLINICAL_TEMPLATES) {
    assert.ok(
      !/ramesh kumar|dr\. rekha khanna|dr\.?\s*_{3,}|on\s+mrs\.\s/i.test(tpl.htmlContent),
      `Unexpected hardcoded person/doctor blank placeholder in ${tpl.id}`
    );
  }
});

test('barcodeGenerator: valid Code128B bars and vacutainer tube grouping', () => {
  const encoded = barcodeGenerator.encodeCode128B('ATL-2610-0001');
  assert.equal(encoded.sanitized, 'ATL-2610-0001');
  assert.ok(encoded.bars.length > 20);
  assert.ok(encoded.totalWidth > 100);
  for (const bar of encoded.bars) {
    assert.ok(bar.width >= 1 && bar.width <= 4);
    assert.ok(bar.x >= 10);
  }

  const tubes = barcodeGenerator.groupOrderTestsByTube([
    { id: 't1', name: 'CBC', sampleType: 'Tube (EDTA)' },
    { id: 't2', name: 'FBS', sampleType: 'Tube (Fluoride)' },
    { id: 't3', name: 'LFT', sampleType: 'Tube (Serum / SST)' }
  ]);
  assert.equal(tubes.length, 3);
  assert.deepEqual(
    tubes.map(t => t.tubeKey),
    ['EDTA', 'FLUORIDE', 'SERUM']
  );
  assert.equal(tubes[0].capColorHex, '#7c3aed');
});

test('pathologyEngine: age/gender reference ranges, H/L/Critical flags & TAT SLA', () => {
  const femalePanel = pathologyEngine.getStructuredPanelForTest('Complete Blood Count (CBC)', 30, 'Female');
  const malePanel = pathologyEngine.getStructuredPanelForTest('Complete Blood Count (CBC)', 30, 'Male');
  const femHb = femalePanel.find(p => p.key === 'hb');
  const maleHb = malePanel.find(p => p.key === 'hb');
  assert.ok(femHb && maleHb);
  assert.notEqual(femHb.rangeLabel, maleHb.rangeLabel);

  assert.equal(pathologyEngine.evaluateParameterFlag('6.5', 12.0, 15.5, 7.0, 20.0), 'CRITICAL_LOW');
  assert.equal(pathologyEngine.evaluateParameterFlag('11.0', 12.0, 15.5, 7.0, 20.0), 'LOW');
  assert.equal(pathologyEngine.evaluateParameterFlag('13.5', 12.0, 15.5, 7.0, 20.0), 'NORMAL');
  assert.equal(pathologyEngine.evaluateParameterFlag('17.0', 12.0, 15.5, 7.0, 20.0), 'HIGH');
  assert.equal(pathologyEngine.evaluateParameterFlag('22.0', 12.0, 15.5, 7.0, 20.0), 'CRITICAL_HIGH');

  const now = Date.now();
  const sixHoursAgo = new Date(now - 6 * 3600 * 1000).toISOString();
  const breached = pathologyEngine.calculateTatStatus(sixHoursAgo, [{ tatHours: 4 }], 'ORDER_PLACED', now);
  assert.equal(breached.state, 'BREACHED');

  const completed = pathologyEngine.calculateTatStatus(sixHoursAgo, [{ tatHours: 4 }], 'VERIFIED', now);
  assert.equal(completed.state, 'COMPLETED');
});

test('htmlSanitizer: strips executable vectors while keeping clinical layout markup', () => {
  const dirty = '<p><strong>Liver:</strong> Normal</p><script>alert("xss")</script><img src="javascript:alert(1)" onerror="alert(2)">';
  const clean = htmlSanitizer.sanitizeClinicalHtml(dirty);
  assert.ok(clean.includes('<p><strong>Liver:</strong> Normal</p>'));
  assert.ok(!/<script/i.test(clean));
  assert.ok(!/onerror=/i.test(clean));
  assert.ok(!/javascript:/i.test(clean));

  assert.equal(htmlSanitizer.escapeHtml('<"Tom & Jerry">'), '&lt;&quot;Tom &amp; Jerry&quot;&gt;');
});

test('entityMatching: dot-agnostic doctor lookup, search query matching & historical order recovery', () => {
  assert.equal(
    entityMatching.normalizeDoctorLookupKey('DR.KHURSHID PATEL'),
    entityMatching.normalizeDoctorLookupKey('Dr. Khurshid Patel')
  );
  assert.equal(
    entityMatching.normalizeDoctorLookupKey('DR.KHURSHID PATEL'),
    'khursidpatel'
  );

  const sampleDoc = {
    id: 'doc-kp-1',
    name: 'DR. KHURSHID PATEL',
    specialty: 'Recovered from Order History',
    hospital: 'Order Ledger History'
  };
  assert.equal(entityMatching.matchesDoctorSearchQuery(sampleDoc, 'khurshid'), true);
  assert.equal(entityMatching.matchesDoctorSearchQuery(sampleDoc, 'dr khurshid'), true);
  assert.equal(entityMatching.matchesDoctorSearchQuery(sampleDoc, 'dr.khurshid'), true);
  assert.equal(entityMatching.matchesDoctorSearchQuery(sampleDoc, 'Khurshid Patel'), true);

  const recovered = entityMatching.buildRecoveredOrderDoctors(
    [{ id: 'doc-1', name: 'Dr. Rejected Doc', status: 'REJECTED' }],
    [
      { id: 'ord-1', referringDoctorName: 'DR. KHURSHID PATEL', isDeleted: false },
      { id: 'ord-2', referringDoctorName: 'Dr. Deleted Doc', isDeleted: false },
      { id: 'ord-3', referringDoctorName: 'Dr. Rejected Doc', isDeleted: false },
      { id: 'ord-4', referringDoctorName: 'Direct / Walk-in', isDeleted: false }
    ],
    ['Dr. Deleted Doc']
  );

  assert.equal(recovered.length, 1);
  assert.equal(recovered[0].name, 'DR. KHURSHID PATEL');
  assert.equal(recovered[0].id, 'hist-doc-khursidpatel');

  // Role permissions: Super Admin & Center Manager can change existing order doctor/beneficiary; Receptionist cannot
  assert.equal(entityMatching.canEditOrderDoctorOrBeneficiary('SUPER_ADMIN', true), true);
  assert.equal(entityMatching.canEditOrderDoctorOrBeneficiary('CENTER_MANAGER', true), true);
  assert.equal(entityMatching.canEditOrderDoctorOrBeneficiary('RECEPTIONIST', true), false);
  assert.equal(entityMatching.canEditOrderDoctorOrBeneficiary('RECEPTIONIST', false), true);
});
