import { DiagnosticOrder, OrderStatus, Patient, PaymentMode } from '../types';
import { findCatalogTest, findCatalogTestPrice } from './catalogIndex';

export { findCatalogTestPrice };

/**
 * Returns local YYYY-MM-DD string according to the client/system local time
 */
export const getLocalYYYYMMDD = (d: Date = new Date()): string => {
  const yy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
};

/**
 * Normalizes any date string or Date object to a clean local 'YYYY-MM-DD' string.
 * Accurately parses ISO strings, Indian format DD/MM/YYYY, DD-MM-YYYY, Date objects, and ATLS invoice keys.
 */
export const normalizeToYYYYMMDD = (dateInput: string | Date | undefined | null): string => {
  if (!dateInput) return '';
  if (dateInput instanceof Date) {
    if (isNaN(dateInput.getTime())) return '';
    return getLocalYYYYMMDD(dateInput);
  }

  const str = String(dateInput).trim();
  if (!str) return '';

  // 1. Direct match ISO timestamp with explicit timezone ('Z' or ±HH:MM): evaluate in local timezone cleanly
  if (/^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(str)) {
    const parsedIso = new Date(str);
    if (!isNaN(parsedIso.getTime()) && parsedIso.getFullYear() >= 2000 && parsedIso.getFullYear() <= 2099) {
      return getLocalYYYYMMDD(parsedIso);
    }
  }

  // 2. Direct date-only or local YYYY-MM-DD match
  const ymdMatch = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (ymdMatch) {
    const yNum = parseInt(ymdMatch[1], 10);
    const mNum = parseInt(ymdMatch[2], 10);
    const dNum = parseInt(ymdMatch[3], 10);
    if (yNum >= 2000 && yNum <= 2099 && mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) {
      return `${yNum}-${String(mNum).padStart(2, '0')}-${String(dNum).padStart(2, '0')}`;
    }
  }

  // 3. Match DD/MM/YYYY or DD-MM-YYYY with bounds validation (safely recovers swapped US MM/DD/YYYY if second > 12)
  const dmyMatch = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (dmyMatch) {
    let part1 = parseInt(dmyMatch[1], 10);
    let part2 = parseInt(dmyMatch[2], 10);
    const yNum = parseInt(dmyMatch[3], 10);
    if (part2 > 12 && part1 >= 1 && part1 <= 12) {
      const swap = part1;
      part1 = part2;
      part2 = swap;
    }
    if (yNum >= 2000 && yNum <= 2099 && part2 >= 1 && part2 <= 12 && part1 >= 1 && part1 <= 31) {
      return `${yNum}-${String(part2).padStart(2, '0')}-${String(part1).padStart(2, '0')}`;
    }
  }

  // 4. Fallback: Parse using new Date(str)
  try {
    const parsed = new Date(str);
    if (!isNaN(parsed.getTime()) && parsed.getFullYear() >= 2000 && parsed.getFullYear() <= 2099) {
      return getLocalYYYYMMDD(parsed);
    }
  } catch {}

  // 5. Check if string contains invoice key like ATLS261012.00001
  const invMatch = str.match(/ATLS(\d{2})(\d{2})(\d{2})/i);
  if (invMatch) {
    return `20${invMatch[1]}-${invMatch[2]}-${invMatch[3]}`;
  }

  return '';
};

/**
 * Formats a Date object as an ISO-8601 string with local timezone offset (e.g. 2026-10-08T21:55:00.000+05:30)
 * so that both string prefix splitting (.split('T')[0]) and Date parsing in local time always yield the exact same calendar day.
 */
export const toLocalISOString = (d: Date = new Date()): string => {
  const valid = isNaN(d.getTime()) ? new Date() : d;
  const yy = valid.getFullYear();
  const mm = String(valid.getMonth() + 1).padStart(2, '0');
  const dd = String(valid.getDate()).padStart(2, '0');
  const hh = String(valid.getHours()).padStart(2, '0');
  const mi = String(valid.getMinutes()).padStart(2, '0');
  const ss = String(valid.getSeconds()).padStart(2, '0');
  const ms = String(valid.getMilliseconds()).padStart(3, '0');
  const tzOffset = -valid.getTimezoneOffset();
  const sign = tzOffset >= 0 ? '+' : '-';
  const absOffset = Math.abs(tzOffset);
  const tzH = String(Math.floor(absOffset / 60)).padStart(2, '0');
  const tzM = String(absOffset % 60).padStart(2, '0');
  return `${yy}-${mm}-${dd}T${hh}:${mi}:${ss}.${ms}${sign}${tzH}:${tzM}`;
};

/**
 * Accurately parses any date format (DD/MM/YYYY, DD-MM-YYYY, ISO, timestamps) into a JavaScript Date object,
 * preventing US-style month/day inversion and preventing UTC 'Z' conversion from shifting local IST dates by +1 or -1 day.
 */
export const parseSafeDate = (val?: string | number | Date | null): Date => {
  if (!val) return new Date();
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? new Date() : val;
  }
  if (typeof val === 'number') {
    const d = new Date(val);
    return isNaN(d.getTime()) ? new Date() : d;
  }

  const str = String(val).trim();
  if (!str) return new Date();

  const ymd = normalizeToYYYYMMDD(str);
  if (ymd) {
    const [y, m, d] = ymd.split('-').map(Number);

    // If ISO string with explicit timezone offset, trust JS Date instant without mixing UTC date + local hours
    if (str.includes('T')) {
      const isoTimeMatch = str.match(/T(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.(\d+))?(Z|[+-]\d{2}:?\d{2})?/i);
      if (isoTimeMatch) {
        const tzPart = isoTimeMatch[5] || '';
        if (tzPart) {
          const parsedInst = new Date(str);
          if (!isNaN(parsedInst.getTime()) && parsedInst.getFullYear() >= 2000 && parsedInst.getFullYear() <= 2099) {
            return parsedInst;
          }
        } else {
          const rawH = parseInt(isoTimeMatch[1], 10);
          const rawMin = parseInt(isoTimeMatch[2], 10);
          const rawSec = isoTimeMatch[3] ? parseInt(isoTimeMatch[3], 10) : 0;
          const rawMs = isoTimeMatch[4] ? parseInt(isoTimeMatch[4].slice(0, 3).padEnd(3, '0'), 10) : 0;
          const localNoTz = new Date(y, m - 1, d, rawH, rawMin, rawSec, rawMs);
          if (!isNaN(localNoTz.getTime())) return localNoTz;
        }
      }
    }

    const timeMatch = str.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?/i);
    let hrs = 12, mins = 0, secs = 0;
    if (timeMatch) {
      hrs = parseInt(timeMatch[1], 10);
      mins = parseInt(timeMatch[2], 10);
      secs = timeMatch[3] ? parseInt(timeMatch[3], 10) : 0;
      const isPm = /pm/i.test(timeMatch[4] || '');
      const isAm = /am/i.test(timeMatch[4] || '');
      if (isPm && hrs < 12) hrs += 12;
      if (isAm && hrs === 12) hrs = 0;
    }
    // Deterministic 12:00:00 fallback for date-only inputs prevents unstable sorting ticks every second
    const dateObj = new Date(y, m - 1, d, hrs, mins, secs);
    if (!isNaN(dateObj.getTime())) {
      return dateObj;
    }
  }

  try {
    const d = new Date(str);
    if (!isNaN(d.getTime()) && d.getFullYear() >= 2000 && d.getFullYear() <= 2099) {
      return d;
    }
  } catch {}

  return new Date();
};

/**
 * Returns a standardized local-offset ISO date-time string from any input format,
 * ensuring the YYYY-MM-DD prefix and local Date representation never diverge across timezones.
 */
export const parseDateToISO = (val?: string | number | Date | null): string => {
  return toLocalISOString(parseSafeDate(val));
};

/**
 * Builds a timezone-safe ISO timestamp from a user-selected YYYY-MM-DD date and HH:mm (or 12h) time.
 * Guarantees that the calendar date never shifts by +1 or -1 day in IST or UTC.
 */
export const buildSafeISOFromLocalDateAndTime = (
  dateInput?: string | null,
  timeInput?: string | null,
  fallbackISO?: string | null
): string => {
  const normDate = normalizeToYYYYMMDD(dateInput) || normalizeToYYYYMMDD(fallbackISO) || getLocalYYYYMMDD();
  const [y, m, d] = normDate.split('-').map(Number);

  let hrs = 12;
  let mins = 0;
  let secs = 0;

  if (fallbackISO) {
    const fb = parseSafeDate(fallbackISO);
    if (!isNaN(fb.getTime())) {
      hrs = fb.getHours();
      mins = fb.getMinutes();
      secs = fb.getSeconds();
    }
  } else {
    const now = new Date();
    hrs = now.getHours();
    mins = now.getMinutes();
    secs = now.getSeconds();
  }

  if (timeInput && String(timeInput).trim()) {
    const tStr = String(timeInput).trim();
    const tMatch = tStr.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?/i);
    if (tMatch) {
      let parsedH = parseInt(tMatch[1], 10);
      const parsedM = parseInt(tMatch[2], 10);
      const parsedS = tMatch[3] ? parseInt(tMatch[3], 10) : 0;
      const ampm = (tMatch[4] || '').toLowerCase();
      if (ampm === 'pm' && parsedH < 12) parsedH += 12;
      if (ampm === 'am' && parsedH === 12) parsedH = 0;
      if (!isNaN(parsedH) && parsedH >= 0 && parsedH <= 23) hrs = parsedH;
      if (!isNaN(parsedM) && parsedM >= 0 && parsedM <= 59) mins = parsedM;
      if (!isNaN(parsedS) && parsedS >= 0 && parsedS <= 59) secs = parsedS;
    }
  }

  const localDate = new Date(y, m - 1, d, hrs, mins, secs, 0);
  return toLocalISOString(localDate);
};

/**
 * Robust date formatter that safely handles invalid dates, corrupted timestamps, and prevents timezone day shifts
 */
export const formatSafeDate = (dateVal?: string | number | Date | null): string => {
  if (!dateVal) return new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  try {
    const ymd = normalizeToYYYYMMDD(dateVal as any);
    if (ymd) {
      const [y, m, d] = ymd.split('-').map(Number);
      if (y >= 2000 && y <= 2099 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        return new Date(y, m - 1, d, 12, 0, 0).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric'
        });
      }
    }
    const d = parseSafeDate(dateVal);
    if (isNaN(d.getTime()) || d.getFullYear() < 2000 || d.getFullYear() > 2099) {
      return new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    }
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }
};

export const formatSafeTime = (dateVal?: string | number | Date | null): string => {
  if (!dateVal) return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  try {
    const d = parseSafeDate(dateVal);
    if (isNaN(d.getTime()) || d.getFullYear() < 2000 || d.getFullYear() > 2099) {
      return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
};

export const formatSafeDateTime = (dateVal?: string | number | Date | null): string => {
  return `${formatSafeDate(dateVal)} ${formatSafeTime(dateVal)}`;
};

/**
 * Returns current formatted 12-hour time string (e.g. "03:45 PM")
 */
export const getCurrent12HourTime = (): string => {
  return new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
};

/**
 * Returns current formatted 24-hour time string (e.g. "15:45") suitable for HTML time pickers
 */
export const getCurrent24HourTime = (): string => {
  const d = new Date();
  const hrs = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  return `${hrs}:${mins}`;
};

/**
 * Converts 24-hour time "15:45" to 12-hour "03:45 PM"
 */
export const convert24To12HourTime = (time24?: string): string => {
  if (!time24) return getCurrent12HourTime();
  if (time24.includes('AM') || time24.includes('PM') || time24.includes('am') || time24.includes('pm')) {
    return time24;
  }
  if (time24.includes('GMT') || time24.includes('1899') || time24.includes('T')) {
    try {
      const d = new Date(time24);
      if (!isNaN(d.getTime())) {
        return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
      }
    } catch {}
  }
  const parts = time24.split(':');
  if (parts.length < 2) return time24;
  let h = parseInt(parts[0], 10);
  const m = parts[1].slice(0, 2);
  if (isNaN(h)) return time24;
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  h = h ? h : 12;
  const hStr = h < 10 ? `0${h}` : `${h}`;
  return `${hStr}:${m} ${ampm}`;
};

/**
 * Converts 12-hour time "03:45 PM" to 24-hour "15:45"
 */
export const convert12To24HourTime = (time12?: string): string => {
  if (!time12) return getCurrent24HourTime();
  if (!time12.includes('AM') && !time12.includes('PM') && !time12.includes('am') && !time12.includes('pm')) {
    return time12;
  }
  const isPM = /pm/i.test(time12);
  const isAM = /am/i.test(time12);
  const clean = time12.replace(/[^\d:]/g, '');
  const parts = clean.split(':');
  if (parts.length < 2) return getCurrent24HourTime();
  let h = parseInt(parts[0], 10);
  const m = parts[1].slice(0, 2);
  if (isPM && h < 12) h += 12;
  if (isAM && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${m}`;
};

/**
 * Detects legacy shifted columns or corrupted fields from older Google Sheet imports and restores them
 */
export const sanitizeOrderRecord = (ord: any, existingPatients: Patient[] = []): DiagnosticOrder => {
  if (!ord || typeof ord !== 'object') {
    return ord;
  }

  const rawInvoice = String(ord.invoiceNumber || '').trim();
  const rawCreatedAt = String(ord.createdAt || '').trim();
  const rawPatientName = String(ord.patient?.name || '').trim();
  const rawPatientId = String(ord.patientId || ord.patient?.id || '').trim();
  const rawDoc = String(ord.referringDoctorName || '').trim();
  const rawBeneficiary = String(ord.commissionBeneficiaryName || '').trim();

  // 1. Recover Valid Creation Timestamp using timezone-safe parseDateToISO
  // In Orders_ATL_MAIN, the invoice number format ATLSyymmdd.nnnnn directly carries the true order booking date.
  // Prioritize actual order date from invoice number if rawCreatedAt was filled by sync timestamp (which is today).
  let dateFromInvoice = '';
  const invDateMatch = rawInvoice.match(/^ATLS(\d{2})(\d{2})(\d{2})/i);
  if (invDateMatch) {
    const invYY = invDateMatch[1];
    const invMM = invDateMatch[2];
    const invDD = invDateMatch[3];
    dateFromInvoice = `20${invYY}-${invMM}-${invDD}T12:00:00.000+05:30`;
  }

  // Canonical invoice numbers (e.g. ATLS261116.00001) must ALWAYS be preserved as-is!
  let cleanInvoice = rawInvoice;

  let validDate = '';
  // If rawCreatedAt has a genuine booking date (e.g. 2026-10-25T11:50:00), respect it as the absolute truth.
  // Only fallback to invoice-encoded date if rawCreatedAt is completely missing or is an invalid date.
  if (rawCreatedAt && !rawCreatedAt.includes('T') && !rawCreatedAt.includes('-') && dateFromInvoice) {
    validDate = dateFromInvoice;
  } else if (rawCreatedAt) {
    validDate = parseDateToISO(rawCreatedAt);
  } else if (dateFromInvoice) {
    validDate = dateFromInvoice;
  } else {
    validDate = parseDateToISO(rawInvoice.includes('T') ? rawInvoice : (ord.createdAt || new Date().toISOString()));
  }

  // Helper to validate human name vs system code / price number
  const isInvalidHumanName = (nameStr: string) => {
    if (!nameStr) return true;
    const trimmed = nameStr.trim();
    if (!trimmed) return true;
    if (/^\d+(\.\d+)?$/.test(trimmed)) return true; // Pure numbers like 4400, 6000
    if (/^\d+Y\s*\//i.test(trimmed)) return true; // Age gender string like 28Y / Female
    if (/^(atl-bar|atl-p|atl-ord|atl-main|cnt-|bar-|inv-|emp-|sample|order|ck\d)/i.test(trimmed)) return true;
    if (['female', 'male', 'other', 'direct / walk-in', 'direct walk-in', 'null', 'undefined'].includes(trimmed.toLowerCase())) return true;
    return false;
  };

  // 2. Recover UHID & Patient Name
  let matchedPatient = existingPatients.find(p =>
    (rawPatientId && p.id === rawPatientId) ||
    (rawPatientName && p.name && p.name.trim().toLowerCase() === rawPatientName.trim().toLowerCase()) ||
    (ord.patient?.phone && p.phone && p.phone === ord.patient.phone)
  );

  let realUHID = rawPatientId || matchedPatient?.id || (rawInvoice ? `PAT-${rawInvoice.replace(/^ATL-ORD-/, '')}` : `PAT-${Date.now()}`);
  let realName = '';
  let realPhone = '';
  let realGender: 'Male' | 'Female' | 'Other' = 'Male';
  let realAge = 30;
  let explicitInfantAge = false;

  // Check if rawPatientName is actually a UHID/Invoice number (shifted row)
  if (/^(CK|ATL-P-)\d+/i.test(rawPatientName)) {
    realUHID = rawPatientName;
  } else if (/^(CK|ATL-P-)\d+/i.test(rawPatientId)) {
    realUHID = rawPatientId;
  }

  // Extract patient name
  if (!isInvalidHumanName(rawPatientName)) {
    realName = rawPatientName;
  } else if (typeof ord.patient?.age === 'string' && !isInvalidHumanName(ord.patient.age)) {
    // In shifted rows from Google Sheets, the patient name was in Age/Gender column
    realName = String(ord.patient.age).trim();
  } else if (typeof ord.referringDoctorName === 'string' && !isInvalidHumanName(ord.referringDoctorName) && !/^\d+$/.test(ord.referringDoctorName)) {
    realName = String(ord.referringDoctorName).trim();
  }

  // Look up existing patients if available
  if (!realName && realUHID) {
    const pMatch = existingPatients.find(p => p.id === realUHID);
    if (pMatch && pMatch.name && !isInvalidHumanName(pMatch.name)) {
      realName = pMatch.name;
      if (pMatch.phone) realPhone = pMatch.phone;
      if (pMatch.gender) realGender = pMatch.gender as any;
      if (pMatch.age !== undefined) realAge = pMatch.age;
    }
  }

  // Fallback to generic safe name - NEVER hardcode staff/admin name
  if (!realName || isInvalidHumanName(realName)) {
    realName = 'Walk-in Patient';
  }

  // Preserve infant age (0 years when ageMonths or ageDays > 0)
  const hasSubYearAge = Boolean(Number(ord.patient?.ageMonths) > 0 || Number(ord.patient?.ageDays) > 0);
  if (typeof ord.patient?.gender === 'string' && /^\d+$/.test(ord.patient.gender)) {
    // In shifted rows, age was in the Gender column
    realAge = parseInt(ord.patient.gender, 10) || 30;
  } else if (typeof ord.patient?.age === 'number' && ord.patient.age === 0 && hasSubYearAge) {
    realAge = 0;
    explicitInfantAge = true;
  } else if (typeof ord.patient?.age === 'number' && ord.patient.age > 0 && ord.patient.age <= 120) {
    realAge = ord.patient.age;
  } else if (typeof ord.patient?.age === 'string' && /^\d+$/.test(ord.patient.age.trim())) {
    const parsedA = parseInt(ord.patient.age.trim(), 10);
    if (parsedA === 0 && hasSubYearAge) {
      realAge = 0;
      explicitInfantAge = true;
    } else if (parsedA > 0) {
      realAge = parsedA;
    }
  } else if (!explicitInfantAge && matchedPatient?.age !== undefined) {
    realAge = matchedPatient.age;
  }

  // Extract gender safely (infer from honorific title if gender cell is missing/invalid)
  if (ord.patient?.phone && ['Female', 'Male', 'Other'].includes(String(ord.patient.phone))) {
    realGender = ord.patient.phone as any;
  } else if (ord.patient?.gender && ['Female', 'Male', 'Other'].includes(String(ord.patient.gender))) {
    realGender = ord.patient.gender as any;
  } else if (/^(Mrs\.?|Ms\.?|Miss|Smt\.?)\s/i.test(realName)) {
    realGender = 'Female';
  } else if (/^(Mr\.?|Mast\.?|Shri)\s/i.test(realName)) {
    realGender = 'Male';
  }

  // Extract phone number safely
  if (/^\d{8,14}$/.test(rawDoc)) {
    // In shifted rows, phone was in Referring Doctor column
    realPhone = rawDoc;
  } else if (ord.patient?.phone && /^\d{6,14}$/.test(String(ord.patient.phone).replace(/[^0-9]/g, ''))) {
    realPhone = String(ord.patient.phone).replace(/[^0-9]/g, '');
  }

  // 3. Recover Doctor & Beneficiary
  const isInvalidDoctorName = (docStr: string) => {
    if (!docStr) return true;
    const trimmed = docStr.trim();
    if (!trimmed) return true;
    if (/^\d+(\.\d+)?$/.test(trimmed)) return true;
    if (/^(bhms|bams|mbbs|md|ms|dnb|bpt|mpt|bds|mds)(\s+(bhms|bams|mbbs|md|ms|dnb|bpt|mpt|bds|mds))*$/i.test(trimmed)) return true;
    if (/^(atl-main|cnt-|atl-bar|atl-p|atl-ord|bar-|inv-|emp-|sample|order)/i.test(trimmed)) return true;
    if (/^(no|none|null|undefined|na|n\/a|nil|-+)$/i.test(trimmed)) return true;
    if (['sample_collected', 'processing', 'result_entered', 'verified', 'completed', 'order_placed', 'cancelled'].includes(trimmed.toLowerCase())) return true;
    return false;
  };

  let realDoctor = 'Direct Walk-in';
  let realBeneficiary = rawBeneficiary || ord.commissionBeneficiaryName || '';

  // Recover Doctor if it was shifted into discountReason or notes
  let candidateDoctor = rawDoc;
  if (isInvalidDoctorName(candidateDoctor) || /^\d+$/.test(candidateDoctor)) {
    if (ord.discountReason && !isInvalidDoctorName(ord.discountReason) && !/concession/i.test(ord.discountReason)) {
      candidateDoctor = ord.discountReason;
    }
  }

  if (candidateDoctor && !isInvalidDoctorName(candidateDoctor) && !/^\d{8,14}$/.test(candidateDoctor)) {
    if (candidateDoctor.includes(' | Ben: ')) {
      const parts = candidateDoctor.split(' | Ben: ');
      realDoctor = parts[0].trim();
      if (parts[1] && parts[1].trim()) {
        realBeneficiary = parts[1].trim();
      }
    } else {
      realDoctor = candidateDoctor;
    }
  } else if (rawBeneficiary && !isInvalidDoctorName(rawBeneficiary) && !/^\d{8,14}$/.test(rawBeneficiary)) {
    realDoctor = rawBeneficiary;
  }
  if (!realBeneficiary) {
    realBeneficiary = realDoctor;
  }
  const normalizeCanonicalPartner = (str: string) => {
    if (!str) return str;
    const lower = str.trim().toLowerCase();
    if (lower === 'galaxy hospital' || lower === 'galaxy hospital khajrana' || lower === 'galaxy hospital khajrana ') {
      return 'Galaxy hospital khajrana';
    }
    if (lower.includes('deepak') && (lower.includes('geeta') || lower.includes('gita'))) {
      return 'DEEPAK GITA BHAWAN';
    }
    if (lower.includes('irfan') && (lower.includes('thyro') || lower.includes('cear') || lower.includes('care'))) {
      return 'IRFAN THYRO CARE';
    }
    if (lower.includes('loyal') && lower.includes('multi')) {
      return 'LOYAL MULTISPECIALITY';
    }
    if (lower.includes('bano') && (lower.includes('madam') || lower.includes('medam'))) {
      return 'Bano Madam';
    }
    if ((lower.includes('naziya') || lower.includes('nazia')) && (lower.includes('shaik') || lower.includes('sheik'))) {
      return 'DR. NAZIYA SHEIKH';
    }
    if (lower.includes('femida') || lower.includes('fehmida')) {
      return 'FEMIDA AASHA';
    }
    if (/^direct[\s/\\-]*walk[\s-]*in$/i.test(lower) || lower === 'walk-in' || lower === 'walkin' || lower === 'direct') {
      return 'Direct Walk-in';
    }
    return str.trim();
  };

  realDoctor = normalizeCanonicalPartner(realDoctor);
  realBeneficiary = normalizeCanonicalPartner(realBeneficiary);

  // 4. Recover and Clean Diagnostic Tests
  let cleanTests: any[] = [];
  if (Array.isArray(ord.tests) && ord.tests.length > 0) {
    const rawItems: any[] = [];
    ord.tests.forEach((t: any) => {
      const tName = String(t?.name || '').trim();
      if (tName.includes(',') && !tName.toLowerCase().includes('ltd') && !tName.toLowerCase().includes('inc')) {
        const parts = tName.split(',');
        parts.forEach((p, pIdx) => {
          const trimmedP = p.trim();
          if (trimmedP) {
            const catalogPrice = findCatalogTestPrice(trimmedP);
            rawItems.push({
              ...t,
              id: `${t.id || 't'}-${pIdx}`,
              name: trimmedP,
              price: catalogPrice
            });
          }
        });
      } else {
        const catalogPrice = findCatalogTestPrice(tName);
        rawItems.push({
          ...t,
          price: (t.price && t.price > 0) ? t.price : catalogPrice
        });
      }
    });

    cleanTests = rawItems.filter((t: any) => {
      const tName = String(t?.name || '').trim();
      const tNameLower = tName.toLowerCase();
      if (!tName) return false;
      if (['female', 'male', 'other', '0', '', 'undefined', 'null', 'nan'].includes(tNameLower)) return false;
      if (!isNaN(Number(tName))) return false;
      if (/^(atl-bar|atl-main|atl-p|atl-ord|bar-|cnt-|inv-|emp-|sample|order)/i.test(tNameLower)) return false;
      return true;
    }).map((t: any, i: number) => {
      const catalogMatch = findCatalogTest(t.id) || findCatalogTest(t.name);
      return {
        id: t.id && !/^t-0\d+$/.test(String(t.id)) ? t.id : (catalogMatch?.id || t.id || `t-diag-${i}`),
        name: String(t.name).trim(),
        code: t.code || catalogMatch?.code || `DIAG-${i + 1}`,
        category: t.category || catalogMatch?.category || 'Radiology',
        department: t.department || catalogMatch?.department || 'General',
        subDepartment: t.subDepartment || catalogMatch?.subDepartment,
        sampleType: t.sampleType || catalogMatch?.sampleType || 'Digital Imaging',
        fastingRequired: t.fastingRequired ?? catalogMatch?.fastingRequired ?? false,
        defaultTemplate: t.defaultTemplate || catalogMatch?.defaultTemplate,
        tatHours: Number(t.tatHours) || Number(catalogMatch?.tatHours) || 4,
        price: (typeof t.price === 'number' && t.price > 0 && t.price <= 200000) ? t.price : (catalogMatch?.price || 1000)
      };
    });
  }

  // If no valid tests exist or was corrupted by column shift, recover actual test from subtotal or remark
  if (cleanTests.length === 0) {
    let recoveredName = '';
    if (typeof ord.subtotal === 'string' && isNaN(Number(ord.subtotal)) && ord.subtotal.trim().length > 2) {
      recoveredName = ord.subtotal.trim();
    } else if (typeof ord.testsSummary === 'string' && ord.testsSummary.trim().length > 2) {
      recoveredName = ord.testsSummary.trim();
    } else if (typeof ord.patientStatusRemark === 'string' && ord.patientStatusRemark.trim().length > 2 && !ord.patientStatusRemark.toLowerCase().includes('remark')) {
      recoveredName = ord.patientStatusRemark.trim();
    }

    const testPrice = (typeof ord.totalAmount === 'number' && ord.totalAmount > 0)
      ? ord.totalAmount
      : ((typeof ord.subtotal === 'number' && ord.subtotal > 0) ? ord.subtotal : (Number(ord.paidAmount) || 1000));

    cleanTests = [
      {
        id: 't-diag-01',
        name: recoveredName || 'Diagnostic Investigation',
        code: 'DIAG-01',
        category: 'Radiology',
        tatHours: 4,
        price: testPrice
      }
    ];
  }

  // 5. Recover Financials and preserve actual order amount
  const parseFinancialAmount = (val: any, defaultVal = 0): number => {
    if (val === null || val === undefined || val === '') return defaultVal;
    if (typeof val === 'number') return isNaN(val) ? defaultVal : val;
    const cleaned = String(val).replace(/[^0-9.-]/g, '');
    const num = parseFloat(cleaned);
    return isNaN(num) ? defaultVal : Math.round(num);
  };

  let numSubtotal = cleanTests.reduce((sum: number, t: any) => sum + (Number(t.price) || 0), 0);
  const parsedTotal = parseFinancialAmount(ord.totalAmount, -1);
  const parsedSubtotal = parseFinancialAmount(ord.subtotal, -1);
  const parsedDiscount = parseFinancialAmount(ord.discountAmount, 0);

  // If subtotal/total are 0 or negative but referringDoctorName holds a numeric amount (from a shifted row), recover price!
  let recoveredAmountFromShiftedDoc = 0;
  if (typeof ord.referringDoctorName === 'string' && /^\d+(\.\d+)?$/.test(ord.referringDoctorName.trim())) {
    recoveredAmountFromShiftedDoc = parseFinancialAmount(ord.referringDoctorName, 0);
  }

  if (parsedTotal > 0) {
    numSubtotal = parsedTotal + parsedDiscount;
  } else if (parsedSubtotal > 0) {
    numSubtotal = parsedSubtotal;
  } else if (recoveredAmountFromShiftedDoc > 0) {
    numSubtotal = recoveredAmountFromShiftedDoc;
  }

  let numDiscount = parsedDiscount;
  if (numDiscount > numSubtotal || numDiscount > 200000) {
    numDiscount = 0;
  }

  let numTotal = Math.max(0, numSubtotal - numDiscount);
  
  // Paid & Due - Calculate from explicit paidAmount and dueAmount numbers first
  let numPaid: number;
  let numDue: number;

  const rawPaid = ord.paidAmount;
  const rawDue = ord.dueAmount;
  const isMarkedPaid = String(ord.paymentStatus || '').toUpperCase() === 'PAID';
  const isDueCreditMode = /due\s*credit/i.test(String(ord.paymentMode || ''));

  if (rawPaid !== undefined && rawPaid !== null && String(rawPaid).trim() !== '') {
    numPaid = Math.max(0, parseFinancialAmount(rawPaid, numTotal));
    numDue = Math.max(0, numTotal - numPaid);
  } else if (rawDue !== undefined && rawDue !== null && String(rawDue).trim() !== '') {
    numDue = Math.max(0, parseFinancialAmount(rawDue, 0));
    numPaid = Math.max(0, numTotal - numDue);
  } else if (isDueCreditMode || String(ord.paymentStatus || '').toUpperCase() === 'DUE') {
    numPaid = 0;
    numDue = numTotal;
  } else if (isMarkedPaid) {
    numPaid = numTotal;
    numDue = 0;
  } else {
    numPaid = numTotal;
    numDue = 0;
  }

  // 6. Generate Clean Invoice Format - Preserve legitimate existing invoice numbers!
  const dObj = new Date(validDate);
  const yy = String(dObj.getFullYear()).slice(-2);
  const mm = String(dObj.getMonth() + 1).padStart(2, '0');
  const dd = String(dObj.getDate()).padStart(2, '0');
  
  // If rawInvoice is empty or shifted, attempt recovery from barcode
  const rawBarcode = String(ord.barcode || '').trim();
  const barcodeMatch = rawBarcode.match(/ATL-BAR-(ATLS\d+\.\d+)/i);
  if ((!cleanInvoice || /\d{4}-\d{2}-\d{2}T/i.test(cleanInvoice)) && barcodeMatch) {
    cleanInvoice = barcodeMatch[1].toUpperCase();
  }

  if (!cleanInvoice || (/\d{4}-\d{2}-\d{2}T/i.test(cleanInvoice) && cleanInvoice.includes('Z'))) {
    if (rawCreatedAt && /^(CK|ATLS|INV)\d+/i.test(rawCreatedAt)) {
      cleanInvoice = rawCreatedAt;
    } else {
      cleanInvoice = `ATLS${yy}${mm}${dd}.${String(Date.now()).slice(-5)}`;
    }
  }

  const rawStatus = String(ord.status || '').trim().toUpperCase();
  const statusAliasMap: Record<string, OrderStatus> = {
    ORDER_PLACED: 'ORDER_PLACED',
    SAMPLE_COLLECTED: 'SAMPLE_COLLECTED',
    SAMPLE_REJECTED: 'SAMPLE_REJECTED',
    RECOLLECTION_REQUIRED: 'RECOLLECTION_REQUIRED',
    IN_PROCESSING: 'IN_PROCESSING',
    PROCESSING: 'IN_PROCESSING',
    RESULT_ENTERED: 'DOCTOR_REVIEW',
    DOCTOR_REVIEW: 'DOCTOR_REVIEW',
    VERIFIED: 'VERIFIED',
    COMPLETED: 'VERIFIED',
    DISPATCHED: 'DISPATCHED'
  };
  const cleanStatus: OrderStatus = statusAliasMap[rawStatus] || 'ORDER_PLACED';

  const cleanStaff = (ord.createdByStaffName && !['reception desk', 'reception staff', 'desk', 'undefined', 'null'].includes(ord.createdByStaffName.toLowerCase().trim()))
    ? ord.createdByStaffName
    : 'Reception Desk';

  const cleanId = (ord.id && !/\d{4}-\d{2}-\d{2}T/i.test(String(ord.id)) && !String(ord.id).startsWith('MO') && String(ord.id) === `ATL-ORD-${cleanInvoice}`)
    ? String(ord.id)
    : `ATL-ORD-${cleanInvoice}`;

  const preservedApptDate = normalizeToYYYYMMDD(ord.appointmentDate) || normalizeToYYYYMMDD(validDate) || ord.appointmentDate;

  return {
    ...ord,
    id: cleanId,
    invoiceNumber: cleanInvoice,
    createdAt: validDate,
    appointmentDate: preservedApptDate,
    patientId: realUHID,
    patient: {
      ...(matchedPatient || {}),
      ...(ord.patient || {}),
      id: realUHID,
      name: realName,
      age: realAge,
      gender: realGender,
      phone: realPhone,
      address: ord.patient?.address || matchedPatient?.address || '',
      registeredAt: ord.patient?.registeredAt || matchedPatient?.registeredAt || validDate,
      registeredCenterId: ord.patient?.registeredCenterId || ord.centerId || 'cnt-01'
    },
    tests: cleanTests,
    subtotal: numSubtotal,
    discountAmount: numDiscount,
    discountPct: numSubtotal > 0 ? Math.round((numDiscount / numSubtotal) * 100) : 0,
    totalAmount: numTotal,
    paidAmount: numPaid,
    dueAmount: numDue,
    paymentMode: (String(ord.paymentMode || '').toLowerCase().includes('split') ? 'Split Payment' : (ord.paymentMode || 'Cash')) as PaymentMode,
    splitPaymentDetails: (() => {
      const rawM = String(ord.paymentMode || '');
      const cMatch = rawM.match(/cash[^0-9]*([0-9]+(?:\.[0-9]+)?)/i);
      const uMatch = rawM.match(/(?:upi|online|qr|card|bank)[^0-9]*([0-9]+(?:\.[0-9]+)?)/i);
      // Priority 1: If raw string has explicit parsed numbers (e.g. "Split: Cash ₹1000 + UPI ₹2000"), ALWAYS honor those numbers
      if (cMatch || uMatch) {
        const cVal = cMatch ? parseFloat(cMatch[1]) : (numPaid - (uMatch ? parseFloat(uMatch[1]) : 0));
        const uVal = uMatch ? parseFloat(uMatch[1]) : (numPaid - cVal);
        return {
          cashAmount: cVal,
          onlineAmount: uVal,
          onlineMode: rawM.toLowerCase().includes('card') ? 'Card' : 'UPI / QR'
        };
      }
      // Priority 2: Structured splitPaymentDetails object
      if (ord.splitPaymentDetails && (ord.splitPaymentDetails.cashAmount !== undefined || ord.splitPaymentDetails.onlineAmount !== undefined)) {
        return ord.splitPaymentDetails;
      }
      // Priority 3: Fallback 50/50 only if generic "Split Payment" with no numbers
      if (rawM.toLowerCase().includes('split')) {
        const cVal = Math.round(numPaid / 2);
        const uVal = numPaid - cVal;
        return {
          cashAmount: cVal,
          onlineAmount: uVal,
          onlineMode: rawM.toLowerCase().includes('card') ? 'Card' : 'UPI / QR'
        };
      }
      return undefined;
    })(),
    paymentStatus: numDue === 0 ? 'PAID' : numPaid > 0 ? 'PARTIAL' : 'DUE',
    status: cleanStatus,
    referringDoctorName: realDoctor,
    commissionBeneficiaryName: realBeneficiary || realDoctor,
    createdByStaffName: cleanStaff,
    barcode: `ATL-BAR-${cleanInvoice}`,
    centerId: ord.centerId || 'cnt-01',
    centerCode: ord.centerCode || 'ATL-MAIN',
    syncedToGoogleSheets: ord.syncedToGoogleSheets !== undefined ? ord.syncedToGoogleSheets : true,
    isDeleted: ord.isDeleted,
    deletionPendingApproval: ord.deletionPendingApproval,
    deletedByStaffName: ord.deletedByStaffName,
    deletionReason: ord.deletionReason,
    deletionRequestedAt: ord.deletionRequestedAt,
    updatedAt: (ord as any).updatedAt
  };
};

/**
 * Normalizes an entire array of orders, eliminates duplicate entries, and re-sequences invoice numbers sequentially
 */

/**
 * Resolves cash and online amounts for an order, handling Split Payment strings and splitPaymentDetails
 */
export const getOrderPaymentSplit = (ord: {
  paymentMode?: string;
  paidAmount?: number;
  refundAmount?: number;
  refundMode?: string;
  splitPaymentDetails?: { cashAmount?: number; onlineAmount?: number; onlineMode?: string };
}): { cash: number; online: number; netCash: number; netOnline: number; refund: number; netCollected: number } => {
  const mode = String(ord.paymentMode || 'Cash').trim();
  const totalPaid = Math.max(0, Number(ord.paidAmount) || 0);
  const refund = Math.min(totalPaid, Math.max(0, Number(ord.refundAmount) || 0));

  let grossCash = 0;
  let grossOnline = 0;

  if (mode.toLowerCase().includes('split')) {
    const cashMatch = mode.match(/cash[^0-9]*([0-9]+(?:\.[0-9]+)?)/i);
    const upiMatch = mode.match(/(?:upi|online|qr|card|bank)[^0-9]*([0-9]+(?:\.[0-9]+)?)/i);
    if (cashMatch || upiMatch) {
      grossCash = cashMatch ? parseFloat(cashMatch[1]) : Math.max(0, totalPaid - (upiMatch ? parseFloat(upiMatch[1]) : 0));
      grossOnline = upiMatch ? parseFloat(upiMatch[1]) : Math.max(0, totalPaid - grossCash);
    } else if (ord.splitPaymentDetails && (ord.splitPaymentDetails.cashAmount !== undefined || ord.splitPaymentDetails.onlineAmount !== undefined)) {
      grossCash = Math.max(0, Number(ord.splitPaymentDetails.cashAmount) || 0);
      grossOnline = Math.max(0, Number(ord.splitPaymentDetails.onlineAmount) || 0);
    } else {
      grossCash = Math.round(totalPaid / 2);
      grossOnline = totalPaid - grossCash;
    }
  } else if (ord.splitPaymentDetails && (ord.splitPaymentDetails.cashAmount !== undefined || ord.splitPaymentDetails.onlineAmount !== undefined)) {
    grossCash = Math.max(0, Number(ord.splitPaymentDetails.cashAmount) || 0);
    grossOnline = Math.max(0, Number(ord.splitPaymentDetails.onlineAmount) || 0);
  } else if (mode.toLowerCase() === 'cash') {
    grossCash = totalPaid;
    grossOnline = 0;
  } else {
    grossCash = 0;
    grossOnline = totalPaid;
  }

  // Deduct refund against explicit refundMode (so cross-channel Cash refund of a UPI order updates Cash accurately!)
  const refundChannel = String(ord.refundMode || (grossCash >= grossOnline ? 'Cash' : 'UPI / QR')).toLowerCase();
  let netCash = grossCash;
  let netOnline = grossOnline;
  if (refund > 0) {
    if (refundChannel === 'cash') {
      netCash = grossCash - refund;
    } else {
      netOnline = grossOnline - refund;
    }
  }

  return {
    cash: grossCash,
    online: grossOnline,
    netCash,
    netOnline,
    refund,
    netCollected: Math.max(0, totalPaid - refund)
  };
};

export const sanitizeOrdersCollection = (rawOrders: any[], existingPatients: Patient[] = []): DiagnosticOrder[] => {
  if (!Array.isArray(rawOrders) || rawOrders.length === 0) return [];

  // 1. Sanitize individual fields preserving genuine canonical invoice numbers
  const sanitizedList = rawOrders.map(o => sanitizeOrderRecord(o, existingPatients));

  // 2. Deduplicate only identical invoice numbers: if two items have identical invoice numbers,
  // preserve the one with higher paid amount, synced status, or later timestamp
  const dedupMap = new Map<string, DiagnosticOrder>();
  sanitizedList.forEach((item, idx) => {
    const key = (item.invoiceNumber || item.id || '').trim().toUpperCase();
    if (!key) return;
    const existing = dedupMap.get(key);
    if (!existing) {
      dedupMap.set(key, item);
      return;
    }

    const normN = (s?: string) => String(s || '').toLowerCase().replace(/^(mr\.?|mrs\.?|ms\.?|miss|smt\.?|shri|master|baby|dr\.?)\s+/i, '').replace(/[^a-z0-9]/g, '');
    const normP = (s?: string) => String(s || '').replace(/\D/g, '').slice(-10);
    const exNameKey = normN(existing.patient?.name);
    const itNameKey = normN(item.patient?.name);
    const sameRealName = exNameKey && itNameKey && exNameKey !== 'walkinpatient' && exNameKey === itNameKey;
    const samePatient =
      (item.patientId && existing.patientId && item.patientId === existing.patientId) ||
      (normP(item.patient?.phone) && normP(existing.patient?.phone) && normP(item.patient?.phone) === normP(existing.patient?.phone)) ||
      sameRealName;

    if (!samePatient) {
      // Preserve colliding orders belonging to DIFFERENT patients across devices
      dedupMap.set(`${key}__${item.patientId || normN(item.patient?.name) || idx}`, item);
      return;
    }

    const existingTime = new Date((existing as any).updatedAt || existing.createdAt).getTime();
    const itemTime = new Date((item as any).updatedAt || item.createdAt).getTime();
    const existingIsDirtyEdit = existing.syncedToGoogleSheets === false && Boolean((existing as any).updatedAt);
    const itemIsDirtyEdit = item.syncedToGoogleSheets === false && Boolean((item as any).updatedAt);

    if (itemIsDirtyEdit && !existingIsDirtyEdit) {
      dedupMap.set(key, item);
    } else if (existingIsDirtyEdit && !itemIsDirtyEdit) {
      // Preserve local uncommitted edit over stale cloud/sheet clone
    } else if (itemTime > existingTime) {
      dedupMap.set(key, item);
    } else if (itemTime === existingTime && !existing.syncedToGoogleSheets && item.syncedToGoogleSheets) {
      dedupMap.set(key, item);
    }
  });

  // Preserve genuine orders and canonical invoice numbers directly from Google Sheets
  return sortOrdersChronologicallyDescending(Array.from(dedupMap.values()));
};

/**
 * Safely extracts a reliable millisecond timestamp for sorting diagnostic orders chronologically.
 * Accurately parses createdAt, appointmentDate, and invoice number prefix (e.g. ATLSyymmdd.nnnnn).
 */
export const getOrderSortTimestamp = (ord?: Partial<DiagnosticOrder> | null): number => {
  if (!ord) return 0;
  // 1. Try parseSafeDate on createdAt
  if (ord.createdAt) {
    const d = parseSafeDate(ord.createdAt);
    const t = d.getTime();
    if (!isNaN(t) && t > 0) return t;
  }
  // 2. Try parseSafeDate on appointmentDate
  if (ord.appointmentDate) {
    const d = parseSafeDate(ord.appointmentDate);
    const t = d.getTime();
    if (!isNaN(t) && t > 0) return t;
  }
  // 3. Extract YYYY-MM-DD from invoice number (ATLSyymmdd.nnnnn)
  const match = String(ord.invoiceNumber || '').match(/^ATLS(\d{2})(\d{2})(\d{2})/i);
  if (match) {
    const d = new Date(`20${match[1]}-${match[2]}-${match[3]}T12:00:00+05:30`);
    const t = d.getTime();
    if (!isNaN(t) && t > 0) return t;
  }
  return 0;
};

/**
 * Strictly sorts diagnostic orders in descending chronological order (newest first).
 * Resolves ties using descending alphanumeric invoice number (e.g. ATLS261113.00006 > ATLS261113.00005).
 */
export const sortOrdersChronologicallyDescending = <T extends Partial<DiagnosticOrder>>(orders: T[]): T[] => {
  if (!Array.isArray(orders)) return [];
  return [...orders].sort((a, b) => {
    const timeA = getOrderSortTimestamp(a);
    const timeB = getOrderSortTimestamp(b);
    if (timeB !== timeA) {
      return timeB - timeA; // Latest date/time first (descending)
    }
    // Secondary tie-breaker: sort by invoice number descending
    const invA = String(a?.invoiceNumber || a?.id || '');
    const invB = String(b?.invoiceNumber || b?.id || '');
    return invB.localeCompare(invA, undefined, { numeric: true, sensitivity: 'base' });
  });
};

/**
 * Formats a patient's age in Years, Months, and Days.
 * Supports passing a Patient-like object or positional `(age, ageMonths, ageDays)` values.
 */
export const formatPatientAgeDisplay = (
  patientOrAge?:
    | Partial<Patient>
    | { age?: number | string; ageMonths?: number | string; ageDays?: number | string; ageDisplay?: string }
    | number
    | string
    | null,
  ageMonthsArg?: number | string,
  ageDaysArg?: number | string
): string => {
  if (patientOrAge === undefined || patientOrAge === null) {
    if (ageMonthsArg === undefined && ageDaysArg === undefined) return '';
  }

  let ageDisplayStr: string | undefined;
  let rawY: number | string | undefined;
  let rawM: number | string | undefined;
  let rawD: number | string | undefined;

  if (typeof patientOrAge === 'object' && patientOrAge !== null) {
    ageDisplayStr = (patientOrAge as any).ageDisplay;
    rawY = patientOrAge.age;
    rawM = patientOrAge.ageMonths;
    rawD = patientOrAge.ageDays;
  } else {
    rawY = patientOrAge ?? 0;
    rawM = ageMonthsArg;
    rawD = ageDaysArg;
  }

  if (ageDisplayStr && typeof ageDisplayStr === 'string' && ageDisplayStr.trim()) {
    return ageDisplayStr.trim();
  }
  const y = typeof rawY === 'number' ? rawY : parseInt(String(rawY || '0'), 10) || 0;
  const m = typeof rawM === 'number' ? rawM : parseInt(String(rawM || '0'), 10) || 0;
  const d = typeof rawD === 'number' ? rawD : parseInt(String(rawD || '0'), 10) || 0;

  const parts: string[] = [];
  if (y > 0) parts.push(`${y}Y`);
  if (m > 0) parts.push(`${m}M`);
  if (d > 0) parts.push(`${d}D`);

  if (parts.length > 0) return parts.join(' ');
  return '0Y';
};

/**
 * Parses full human name into title ('Mr.' | 'Mrs.' | 'Ms.' | 'Mast.' | 'Dr.'), firstName, and lastName
 */
export const parsePatientNameParts = (fullName: string): {
  title: 'Mr.' | 'Mrs.' | 'Ms.' | 'Mast.' | 'Baby' | 'Dr.';
  firstName: string;
  lastName: string;
} => {
  if (!fullName) return { title: 'Mr.', firstName: '', lastName: '' };
  const raw = fullName.trim();
  const match = raw.match(/^(Dr\.|Mr\.|Mrs\.|Ms\.|Mast\.|Baby\.?|Dr|Mr|Mrs|Ms|Mast|Baby)\s+(.*)$/i);
  let title: 'Mr.' | 'Mrs.' | 'Ms.' | 'Mast.' | 'Baby' | 'Dr.' = 'Mr.';
  let remainder = raw;
  if (match) {
    const rawTitle = match[1].toLowerCase().replace(/\./g, '');
    if (rawTitle === 'dr') title = 'Dr.';
    else if (rawTitle === 'mrs') title = 'Mrs.';
    else if (rawTitle === 'ms') title = 'Ms.';
    else if (rawTitle === 'mast') title = 'Mast.';
    else if (rawTitle === 'baby') title = 'Baby';
    else title = 'Mr.';
    remainder = match[2].trim();
  }
  const parts = remainder.split(/\s+/).filter(Boolean);
  const firstName = parts[0] || '';
  const lastName = parts.slice(1).join(' ') || '';
  return { title, firstName, lastName };
};

/**
 * Normalizes patient age components (Years, Months, Days) calendar-accurately
 * relative to a given reference date (defaults to today).
 * 
 * Examples:
 * - 22 Months -> 1 Year, 10 Months
 * - 400 Days -> 1 Year, 1 Month, 5 Days (relative to reference date)
 * - 62 Days relative to March 31 -> 2 Months, 3 Days
 */
export const normalizeAgeCalendar = (
  yearsInput: number | string,
  monthsInput: number | string,
  daysInput: number | string,
  ref: Date = new Date()
): { years: number | ''; months: number | ''; days: number | '' } => {
  const y = Number(yearsInput) || 0;
  const m = Number(monthsInput) || 0;
  const d = Number(daysInput) || 0;

  if (y === 0 && m === 0 && d === 0) {
    return {
      years: yearsInput === 0 || yearsInput === '0' ? 0 : '',
      months: monthsInput === 0 || monthsInput === '0' ? 0 : '',
      days: daysInput === 0 || daysInput === '0' ? 0 : ''
    };
  }

  const today = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());

  // If days are 0, direct monthly breakdown
  if (d === 0) {
    const totalMonths = y * 12 + m;
    const finalY = Math.floor(totalMonths / 12);
    const finalM = totalMonths % 12;
    return {
      years: finalY > 0 ? finalY : (finalM > 0 ? '' : (yearsInput !== '' ? 0 : '')),
      months: finalM > 0 ? finalM : '',
      days: ''
    };
  }

  // Helper to add/subtract months accurately
  const addMonths = (date: Date, months: number): Date => {
    const res = new Date(date);
    const targetMonth = res.getMonth() + months;
    res.setMonth(targetMonth);
    const expectedMonth = ((targetMonth % 12) + 12) % 12;
    if (res.getMonth() !== expectedMonth) {
      res.setDate(0);
    }
    return res;
  };

  // 1. Calculate birth date backwards
  let birthDate = addMonths(today, -(y * 12 + m));
  birthDate.setDate(birthDate.getDate() - d);

  // 2. Compute calendar elapsed time from birthDate to today
  let diffY = today.getFullYear() - birthDate.getFullYear();
  let diffM = today.getMonth() - birthDate.getMonth();
  let diffD = today.getDate() - birthDate.getDate();

  if (diffD < 0) {
    diffM -= 1;
    const daysInPrevMonth = new Date(today.getFullYear(), today.getMonth(), 0).getDate();
    diffD += daysInPrevMonth;
  }

  if (diffM < 0) {
    diffY -= 1;
    diffM += 12;
  }

  return {
    years: diffY > 0 ? diffY : '',
    months: diffM > 0 ? diffM : '',
    days: diffD > 0 ? diffD : ''
  };
};
