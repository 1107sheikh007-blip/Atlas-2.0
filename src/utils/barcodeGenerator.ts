import { DiagnosticTestItem } from '../types';

/**
 * Complete ISO/IEC 15417 Code 128 Subset B encoding table (values 0..106).
 * Generates 11-module bar/space patterns that standard USB/handheld LIS barcode scanners read accurately.
 */
const CODE128_PATTERNS: string[] = [
  '212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
  '221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
  '221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
  '212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
  '231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
  '231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
  '314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
  '112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
  '111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
  '214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
  '114131','311141','411131','211412','211214','211232','2331112'
];

export interface BarcodeBar {
  x: number;
  width: number;
}

/**
 * Encodes an ASCII string (codes 32..126) into valid Code 128 Subset B SVG bars.
 */
export function encodeCode128B(rawValue: string): { bars: BarcodeBar[]; totalWidth: number; sanitized: string } {
  const sanitized = String(rawValue || 'ATL-BAR')
    .replace(/[^\x20-\x7E]/g, '')
    .trim() || 'ATL-BAR';

  const values: number[] = [104]; // Start Code B
  let checksum = 104;

  for (let i = 0; i < sanitized.length; i++) {
    const code = sanitized.charCodeAt(i) - 32;
    if (code >= 0 && code <= 95) {
      values.push(code);
      checksum += code * (i + 1);
    }
  }

  values.push(checksum % 103);
  values.push(106); // Stop

  const bars: BarcodeBar[] = [];
  let cursor = 10; // Quiet zone left (10 modules)

  for (const val of values) {
    const pattern = CODE128_PATTERNS[val] || CODE128_PATTERNS[0];
    for (let j = 0; j < pattern.length; j++) {
      const w = parseInt(pattern[j], 10);
      if (j % 2 === 0) {
        bars.push({ x: cursor, width: w });
      }
      cursor += w;
    }
  }

  return { bars, totalWidth: cursor + 10, sanitized };
}

export interface SpecimenTubeGroup {
  tubeKey: string;
  label: string;
  capColorHex: string;
  capColorName: string;
  badgeClass: string;
  suffixCode: string;
  tests: DiagnosticTestItem[];
}

/**
 * Maps any DiagnosticTestItem sampleType to its physical vacutainer tube / collection container
 * so multi-test orders split cleanly into distinct labeled specimens at phlebotomy.
 */
export function resolveTubeMeta(sampleType?: string): Omit<SpecimenTubeGroup, 'tests'> {
  const s = String(sampleType || '').toLowerCase();

  if (s.includes('edta')) {
    return {
      tubeKey: 'EDTA',
      label: 'Whole Blood (EDTA)',
      capColorHex: '#7c3aed',
      capColorName: 'Lavender Cap',
      badgeClass: 'bg-violet-100 text-violet-800 border-violet-300',
      suffixCode: 'ED'
    };
  }
  if (s.includes('citrate')) {
    return {
      tubeKey: 'CITRATE',
      label: 'Sodium Citrate (3.2%)',
      capColorHex: '#0284c7',
      capColorName: 'Light Blue Cap',
      badgeClass: 'bg-sky-100 text-sky-800 border-sky-300',
      suffixCode: 'CT'
    };
  }
  if (s.includes('fluoride')) {
    return {
      tubeKey: 'FLUORIDE',
      label: 'Sodium Fluoride (Glucose)',
      capColorHex: '#475569',
      capColorName: 'Grey Cap',
      badgeClass: 'bg-slate-200 text-slate-800 border-slate-400',
      suffixCode: 'FL'
    };
  }
  if (s.includes('heparin')) {
    return {
      tubeKey: 'HEPARIN',
      label: 'Sodium Heparin',
      capColorHex: '#16a34a',
      capColorName: 'Green Cap',
      badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
      suffixCode: 'HP'
    };
  }
  if (s.includes('serum') || s.includes('sst') || s.includes('clot')) {
    return {
      tubeKey: 'SERUM',
      label: 'Serum / SST Gel',
      capColorHex: '#d97706',
      capColorName: 'Red / Yellow Cap',
      badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
      suffixCode: 'SR'
    };
  }
  if (s.includes('urine')) {
    return {
      tubeKey: 'URINE',
      label: 'Urine Container',
      capColorHex: '#eab308',
      capColorName: 'Sterile Yellow Cap',
      badgeClass: 'bg-yellow-100 text-yellow-800 border-yellow-300',
      suffixCode: 'UR'
    };
  }
  if (s.includes('stool')) {
    return {
      tubeKey: 'STOOL',
      label: 'Stool Container',
      capColorHex: '#92400e',
      capColorName: 'Stool Scoop Cup',
      badgeClass: 'bg-orange-100 text-orange-800 border-orange-300',
      suffixCode: 'ST'
    };
  }
  if (s.includes('sputum') || s.includes('sterile') || s.includes('fluid') || s.includes('swab')) {
    return {
      tubeKey: 'STERILE',
      label: sampleType || 'Sterile / Swab Specimen',
      capColorHex: '#0d9488',
      capColorName: 'Sterile Specimen',
      badgeClass: 'bg-teal-100 text-teal-800 border-teal-300',
      suffixCode: 'SP'
    };
  }
  if (s.includes('histo') || s.includes('biopsy')) {
    return {
      tubeKey: 'HISTO',
      label: 'Histopathology / Formalin Vial',
      capColorHex: '#be185d',
      capColorName: 'Formalin / Slide',
      badgeClass: 'bg-pink-100 text-pink-800 border-pink-300',
      suffixCode: 'HP'
    };
  }
  return {
    tubeKey: 'IMAGING',
    label: sampleType || 'Imaging / Diagnostic Slip',
    capColorHex: '#334155',
    capColorName: 'Procedure Desk',
    badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-300',
    suffixCode: 'IM'
  };
}

/**
 * Groups an order's ordered tests into distinct physical collection tubes/containers.
 */
export function groupOrderTestsByTube(tests: DiagnosticTestItem[]): SpecimenTubeGroup[] {
  const map = new Map<string, SpecimenTubeGroup>();
  for (const t of tests || []) {
    const meta = resolveTubeMeta(t.sampleType);
    const existing = map.get(meta.tubeKey);
    if (existing) {
      existing.tests.push(t);
    } else {
      map.set(meta.tubeKey, { ...meta, tests: [t] });
    }
  }
  return Array.from(map.values());
}
