import { DiagnosticTestItem, OrderStatus } from '../types';
import { escapeHtml } from './htmlSanitizer';

export type ResultFlag = 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL_LOW' | 'CRITICAL_HIGH';

export interface StructuredParameterSpec {
  key: string;
  name: string;
  unit: string;
  rangeLabel: string;
  min?: number;
  max?: number;
  criticalLow?: number;
  criticalHigh?: number;
  resolveRange?: (ageYears: number, gender: string) => {
    label: string;
    min?: number;
    max?: number;
    criticalLow?: number;
    criticalHigh?: number;
  };
}

export interface StructuredParameterValue {
  key: string;
  name: string;
  value: string;
  unit: string;
  rangeLabel: string;
  min?: number;
  max?: number;
  criticalLow?: number;
  criticalHigh?: number;
  flag: ResultFlag;
}

const normGender = (g?: string) => (String(g || '').toLowerCase().startsWith('f') ? 'Female' : 'Male');

const CBC_SPECS: StructuredParameterSpec[] = [
  {
    key: 'hb',
    name: 'Hemoglobin (Hb)',
    unit: 'g/dL',
    rangeLabel: '13.0 - 17.0',
    resolveRange: (age, g) => {
      if (age < 1) return { label: '10.5 - 14.5', min: 10.5, max: 14.5, criticalLow: 7.0, criticalHigh: 22.0 };
      if (age < 12) return { label: '11.5 - 15.5', min: 11.5, max: 15.5, criticalLow: 7.0, criticalHigh: 20.0 };
      return normGender(g) === 'Female'
        ? { label: '12.0 - 15.5', min: 12.0, max: 15.5, criticalLow: 7.0, criticalHigh: 20.0 }
        : { label: '13.0 - 17.0', min: 13.0, max: 17.0, criticalLow: 7.0, criticalHigh: 20.0 };
    }
  },
  {
    key: 'rbc',
    name: 'Total RBC Count',
    unit: 'million/µL',
    rangeLabel: '4.5 - 5.9',
    resolveRange: (age, g) =>
      normGender(g) === 'Female' && age >= 12
        ? { label: '3.9 - 5.2', min: 3.9, max: 5.2 }
        : { label: '4.5 - 5.9', min: 4.5, max: 5.9 }
  },
  {
    key: 'pcv',
    name: 'Hematocrit (PCV)',
    unit: '%',
    rangeLabel: '40 - 50',
    resolveRange: (age, g) =>
      normGender(g) === 'Female' && age >= 12
        ? { label: '36 - 46', min: 36, max: 46, criticalLow: 20, criticalHigh: 62 }
        : { label: '40 - 50', min: 40, max: 50, criticalLow: 20, criticalHigh: 62 }
  },
  { key: 'mcv', name: 'MCV', unit: 'fL', rangeLabel: '80 - 100', min: 80, max: 100 },
  { key: 'mch', name: 'MCH', unit: 'pg', rangeLabel: '27 - 32', min: 27, max: 32 },
  { key: 'mchc', name: 'MCHC', unit: 'g/dL', rangeLabel: '32 - 36', min: 32, max: 36 },
  {
    key: 'tlc',
    name: 'Total Leukocyte Count (WBC)',
    unit: '/cumm',
    rangeLabel: '4000 - 11000',
    resolveRange: (age) =>
      age < 5
        ? { label: '5000 - 15000', min: 5000, max: 15000, criticalLow: 2000, criticalHigh: 35000 }
        : { label: '4000 - 11000', min: 4000, max: 11000, criticalLow: 2000, criticalHigh: 30000 }
  },
  { key: 'neutrophils', name: 'Neutrophils', unit: '%', rangeLabel: '40 - 75', min: 40, max: 75 },
  { key: 'lymphocytes', name: 'Lymphocytes', unit: '%', rangeLabel: '20 - 45', min: 20, max: 45 },
  { key: 'eosinophils', name: 'Eosinophils', unit: '%', rangeLabel: '1 - 6', min: 1, max: 6 },
  { key: 'monocytes', name: 'Monocytes', unit: '%', rangeLabel: '2 - 10', min: 2, max: 10 },
  { key: 'platelets', name: 'Platelet Count', unit: '/cumm', rangeLabel: '150000 - 450000', min: 150000, max: 450000, criticalLow: 30000, criticalHigh: 900000 },
  {
    key: 'esr',
    name: 'ESR (Westergren)',
    unit: 'mm/hr',
    rangeLabel: '0 - 15',
    resolveRange: (age, g) =>
      normGender(g) === 'Female' || age > 50
        ? { label: '0 - 20', min: 0, max: 20 }
        : { label: '0 - 15', min: 0, max: 15 }
  }
];

const LFT_SPECS: StructuredParameterSpec[] = [
  { key: 'tbil', name: 'Total Bilirubin', unit: 'mg/dL', rangeLabel: '0.2 - 1.2', min: 0.2, max: 1.2, criticalHigh: 15.0 },
  { key: 'dbil', name: 'Direct Bilirubin', unit: 'mg/dL', rangeLabel: '0.0 - 0.3', min: 0.0, max: 0.3 },
  { key: 'ibil', name: 'Indirect Bilirubin', unit: 'mg/dL', rangeLabel: '0.2 - 0.8', min: 0.2, max: 0.8 },
  { key: 'sgot', name: 'SGOT (AST)', unit: 'U/L', rangeLabel: '5 - 40', min: 5, max: 40, criticalHigh: 500 },
  { key: 'sgpt', name: 'SGPT (ALT)', unit: 'U/L', rangeLabel: '5 - 45', min: 5, max: 45, criticalHigh: 500 },
  {
    key: 'alp',
    name: 'Alkaline Phosphatase (ALP)',
    unit: 'U/L',
    rangeLabel: '40 - 130',
    resolveRange: (age) =>
      age < 16 ? { label: '60 - 350', min: 60, max: 350 } : { label: '40 - 130', min: 40, max: 130 }
  },
  { key: 'tp', name: 'Total Protein', unit: 'g/dL', rangeLabel: '6.4 - 8.3', min: 6.4, max: 8.3 },
  { key: 'alb', name: 'Serum Albumin', unit: 'g/dL', rangeLabel: '3.5 - 5.2', min: 3.5, max: 5.2, criticalLow: 2.0 },
  { key: 'glob', name: 'Serum Globulin', unit: 'g/dL', rangeLabel: '2.0 - 3.5', min: 2.0, max: 3.5 }
];

const KFT_SPECS: StructuredParameterSpec[] = [
  { key: 'urea', name: 'Blood Urea', unit: 'mg/dL', rangeLabel: '15 - 45', min: 15, max: 45, criticalHigh: 120 },
  { key: 'bun', name: 'BUN', unit: 'mg/dL', rangeLabel: '7 - 20', min: 7, max: 20 },
  {
    key: 'creatinine',
    name: 'Serum Creatinine',
    unit: 'mg/dL',
    rangeLabel: '0.7 - 1.3',
    resolveRange: (age, g) => {
      if (age < 12) return { label: '0.3 - 0.7', min: 0.3, max: 0.7, criticalHigh: 3.5 };
      return normGender(g) === 'Female'
        ? { label: '0.6 - 1.1', min: 0.6, max: 1.1, criticalHigh: 5.0 }
        : { label: '0.7 - 1.3', min: 0.7, max: 1.3, criticalHigh: 5.0 };
    }
  },
  {
    key: 'uric_acid',
    name: 'Uric Acid',
    unit: 'mg/dL',
    rangeLabel: '3.5 - 7.2',
    resolveRange: (_age, g) =>
      normGender(g) === 'Female'
        ? { label: '2.6 - 6.0', min: 2.6, max: 6.0 }
        : { label: '3.5 - 7.2', min: 3.5, max: 7.2 }
  },
  { key: 'na', name: 'Serum Sodium (Na+)', unit: 'mmol/L', rangeLabel: '136 - 145', min: 136, max: 145, criticalLow: 120, criticalHigh: 160 },
  { key: 'k', name: 'Serum Potassium (K+)', unit: 'mmol/L', rangeLabel: '3.5 - 5.1', min: 3.5, max: 5.1, criticalLow: 2.8, criticalHigh: 6.2 },
  { key: 'cl', name: 'Serum Chloride (Cl-)', unit: 'mmol/L', rangeLabel: '98 - 107', min: 98, max: 107 }
];

const LIPID_SPECS: StructuredParameterSpec[] = [
  { key: 'chol', name: 'Total Cholesterol', unit: 'mg/dL', rangeLabel: '120 - 200', min: 120, max: 200 },
  { key: 'tg', name: 'Triglycerides', unit: 'mg/dL', rangeLabel: '40 - 150', min: 40, max: 150, criticalHigh: 1000 },
  {
    key: 'hdl',
    name: 'HDL Cholesterol',
    unit: 'mg/dL',
    rangeLabel: '40 - 60',
    resolveRange: (_age, g) =>
      normGender(g) === 'Female' ? { label: '50 - 70', min: 50, max: 70 } : { label: '40 - 60', min: 40, max: 60 }
  },
  { key: 'ldl', name: 'LDL Cholesterol', unit: 'mg/dL', rangeLabel: '0 - 100', min: 0, max: 100 },
  { key: 'vldl', name: 'VLDL Cholesterol', unit: 'mg/dL', rangeLabel: '5 - 30', min: 5, max: 30 }
];

const THYROID_SPECS: StructuredParameterSpec[] = [
  { key: 't3', name: 'Total T3 (Triiodothyronine)', unit: 'ng/mL', rangeLabel: '0.8 - 2.0', min: 0.8, max: 2.0 },
  { key: 't4', name: 'Total T4 (Thyroxine)', unit: 'µg/dL', rangeLabel: '5.1 - 14.1', min: 5.1, max: 14.1 },
  {
    key: 'tsh',
    name: 'TSH (Ultrasensitive)',
    unit: 'µIU/mL',
    rangeLabel: '0.35 - 4.94',
    resolveRange: (age) =>
      age < 1 ? { label: '0.7 - 6.5', min: 0.7, max: 6.5 } : { label: '0.35 - 4.94', min: 0.35, max: 4.94 }
  }
];

const COAG_SPECS: StructuredParameterSpec[] = [
  { key: 'pt', name: 'Prothrombin Time (PT)', unit: 'sec', rangeLabel: '11.0 - 14.5', min: 11.0, max: 14.5, criticalHigh: 30.0 },
  { key: 'pt_ctrl', name: 'Control Time', unit: 'sec', rangeLabel: '12.0 - 13.5', min: 12.0, max: 13.5 },
  { key: 'inr', name: 'INR', unit: 'ratio', rangeLabel: '0.8 - 1.2', min: 0.8, max: 1.2, criticalHigh: 4.5 },
  { key: 'aptt', name: 'APTT / PTTK', unit: 'sec', rangeLabel: '26.0 - 38.0', min: 26.0, max: 38.0, criticalHigh: 75.0 }
];

const GLUCOSE_SPECS: StructuredParameterSpec[] = [
  { key: 'glucose', name: 'Blood Glucose', unit: 'mg/dL', rangeLabel: '70 - 110', min: 70, max: 110, criticalLow: 45, criticalHigh: 400 },
  { key: 'hba1c', name: 'HbA1c (Glycosylated Hb)', unit: '%', rangeLabel: '4.0 - 5.6', min: 4.0, max: 5.6, criticalHigh: 12.0 }
];

/**
 * Resolves structured numeric parameter specifications adjusted for patient age and gender.
 */
export function getStructuredPanelForTest(
  testName: string,
  ageYears = 30,
  gender = 'Male'
): StructuredParameterValue[] {
  const n = String(testName || '').toLowerCase();
  let specs: StructuredParameterSpec[] = [];

  if (/cbc|hemogram|complete blood|hemoglobin|platelet|tlc|esr\b/.test(n)) specs = CBC_SPECS;
  else if (/lft|liver function|bilirubin|sgot|sgpt/.test(n)) specs = LFT_SPECS;
  else if (/kft|rft|kidney|renal|creatinine|urea|electrolyte/.test(n)) specs = KFT_SPECS;
  else if (/lipid|cholesterol|triglyceride/.test(n)) specs = LIPID_SPECS;
  else if (/thyroid|\btsh\b|\bt3\b|\bt4\b/.test(n)) specs = THYROID_SPECS;
  else if (/prothrombin|\bpt\b|\binr\b|aptt|pttk|coagulation/.test(n)) specs = COAG_SPECS;
  else if (/glucose|sugar|hba1c|\bfbs\b|\bppbs\b|\brbs\b/.test(n)) specs = GLUCOSE_SPECS;

  return specs.map(spec => {
    const resolved = spec.resolveRange
      ? spec.resolveRange(Number(ageYears) || 30, gender)
      : { label: spec.rangeLabel, min: spec.min, max: spec.max, criticalLow: spec.criticalLow, criticalHigh: spec.criticalHigh };

    return {
      key: spec.key,
      name: spec.name,
      value: '',
      unit: spec.unit,
      rangeLabel: resolved.label,
      min: resolved.min,
      max: resolved.max,
      criticalLow: resolved.criticalLow,
      criticalHigh: resolved.criticalHigh,
      flag: 'NORMAL'
    };
  });
}

/**
 * Evaluates numeric observed value against biological reference intervals and critical/panic limits.
 */
export function evaluateParameterFlag(
  rawVal: string,
  min?: number,
  max?: number,
  criticalLow?: number,
  criticalHigh?: number
): ResultFlag {
  const num = parseFloat(String(rawVal || '').replace(/,/g, '').trim());
  if (isNaN(num)) return 'NORMAL';
  if (criticalLow !== undefined && num <= criticalLow) return 'CRITICAL_LOW';
  if (criticalHigh !== undefined && num >= criticalHigh) return 'CRITICAL_HIGH';
  if (min !== undefined && num < min) return 'LOW';
  if (max !== undefined && num > max) return 'HIGH';
  return 'NORMAL';
}

/**
 * Generates clean HTML results table from structured parameter rows, highlighting abnormal & critical values.
 */
export function buildStructuredHtmlTable(rows: StructuredParameterValue[], title: string): string {
  const entered = rows.filter(r => r.value.trim() !== '');
  const source = entered.length > 0 ? entered : rows;
  const rowsHtml = source
    .map(r => {
      const valDisplay = r.value.trim() || '_____';
      const flagBadge =
        r.flag === 'CRITICAL_HIGH'
          ? '<span style="color:#b91c1c;font-weight:700;">CRITICAL HIGH ▲▲</span>'
          : r.flag === 'CRITICAL_LOW'
            ? '<span style="color:#b91c1c;font-weight:700;">CRITICAL LOW ▼▼</span>'
            : r.flag === 'HIGH'
              ? '<span style="color:#dc2626;font-weight:700;">HIGH ▲</span>'
              : r.flag === 'LOW'
                ? '<span style="color:#d97706;font-weight:700;">LOW ▼</span>'
                : '<span style="color:#059669;">Normal</span>';
      const valStyle =
        r.flag === 'CRITICAL_HIGH' || r.flag === 'CRITICAL_LOW' || r.flag === 'HIGH'
          ? 'font-weight:700;color:#b91c1c;'
          : r.flag === 'LOW'
            ? 'font-weight:700;color:#d97706;'
            : 'font-weight:600;color:#0f172a;';

      return `<tr>
        <td>${escapeHtml(r.name)}</td>
        <td style="${valStyle}">${escapeHtml(valDisplay)}</td>
        <td>${escapeHtml(r.unit)}</td>
        <td>${escapeHtml(r.rangeLabel)}</td>
        <td>${r.value.trim() ? flagBadge : ''}</td>
      </tr>`;
    })
    .join('');

  return `
    <h3><strong>${escapeHtml(title || 'CLINICAL PATHOLOGY REPORT')}</strong></h3>
    <table>
      <thead>
        <tr>
          <th>Investigation Parameter</th>
          <th>Observed Value</th>
          <th>Unit</th>
          <th>Biological Ref. Interval</th>
          <th>Status Flag</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  `;
}

export interface TatStatusInfo {
  state: 'COMPLETED' | 'ON_TIME' | 'DUE_SOON' | 'BREACHED';
  tatHours: number;
  deadlineMs: number;
  remainingMinutes: number;
  label: string;
}

/**
 * Calculates SLA deadline and Turnaround Time (TAT) status from order creation timestamp and test tatHours.
 */
export function calculateTatStatus(
  createdAt: string,
  tests: DiagnosticTestItem[],
  orderStatus: OrderStatus,
  nowMs = Date.now()
): TatStatusInfo {
  const tatHours = Math.max(2, ...(tests || []).map(t => Number(t.tatHours) || 4));
  const startMs = new Date(createdAt).getTime();
  const safeStartMs = isNaN(startMs) ? nowMs : startMs;
  const deadlineMs = safeStartMs + tatHours * 3600 * 1000;

  if (orderStatus === 'VERIFIED' || orderStatus === 'DISPATCHED') {
    return {
      state: 'COMPLETED',
      tatHours,
      deadlineMs,
      remainingMinutes: 0,
      label: `Completed (${tatHours}h SLA)`
    };
  }

  const remainingMinutes = Math.round((deadlineMs - nowMs) / 60000);
  if (remainingMinutes < 0) {
    const overdueHrs = Math.max(1, Math.round(Math.abs(remainingMinutes) / 60));
    return {
      state: 'BREACHED',
      tatHours,
      deadlineMs,
      remainingMinutes,
      label: `TAT Breached (+${overdueHrs}h)`
    };
  }
  if (remainingMinutes <= 45) {
    return {
      state: 'DUE_SOON',
      tatHours,
      deadlineMs,
      remainingMinutes,
      label: `Due in ${remainingMinutes}m`
    };
  }
  const hrsLeft = Math.floor(remainingMinutes / 60);
  const minsLeft = remainingMinutes % 60;
  return {
    state: 'ON_TIME',
    tatHours,
    deadlineMs,
    remainingMinutes,
    label: `SLA ${hrsLeft}h ${minsLeft}m left`
  };
}
