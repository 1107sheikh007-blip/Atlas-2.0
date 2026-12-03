import {
  DiagnosticOrder,
  DiagnosticReport,
  DiagnosticTestItem,
  OperatingExpense,
  ReferringDoctor,
  StaffEmployee,
  Patient,
  PatientAppointment,
  DoctorRosterItem,
  AuthUser,
  ActivityLogItem
} from '../types';

let inMemorySessionToken = '';
const SESSION_TOKEN_STORAGE_KEY = 'ATLAS_AUTH_SESSION_TOKEN';

/** Stores the server-issued HMAC session token for authenticated cloud calls. */
export const setAuthSessionToken = (token?: string | null) => {
  const clean = String(token || '').trim();
  inMemorySessionToken = clean;
  try {
    if (typeof sessionStorage !== 'undefined') {
      if (clean) sessionStorage.setItem(SESSION_TOKEN_STORAGE_KEY, clean);
      else sessionStorage.removeItem(SESSION_TOKEN_STORAGE_KEY);
    }
  } catch {}
};

/** Returns the active server-issued session token if present. */
export const getAuthSessionToken = (): string => {
  if (inMemorySessionToken) return inMemorySessionToken;
  try {
    if (typeof sessionStorage !== 'undefined') {
      const saved = sessionStorage.getItem(SESSION_TOKEN_STORAGE_KEY) || '';
      if (saved) inMemorySessionToken = saved;
      return saved;
    }
  } catch {}
  return '';
};

export const EMBEDDED_GOOGLE_SHEETS_URL =
  'https://script.google.com/macros/s/AKfycbx7lf5tjL1_kmqGMmw2tpwaR33geHoCQECxG6tkwEAXcyBnaiu73wvOpQawusAZ8HE/exec';

export const setGoogleSheetsUrl = (url: string) => {
  try {
    const clean = url.trim();
    localStorage.setItem(
      'ATLAS_DIAG_SHEETS_CONFIG',
      JSON.stringify({ webAppUrl: clean, updatedAt: new Date().toISOString() })
    );
  } catch (e) {
    console.warn('Failed to save Google Sheets URL:', e);
  }
};

export const getGoogleSheetsUrl = (): string => {
  try {
    // Check URL query parameters for instant 1-click device pairing (?sheetsUrl=... or ?backendUrl=...)
    if (typeof window !== 'undefined' && window.location.search) {
      const searchParams = new URLSearchParams(window.location.search);
      const paramUrl =
        searchParams.get('sheetsUrl') ||
        searchParams.get('backendUrl') ||
        searchParams.get('cloudUrl');
      if (paramUrl && paramUrl.trim().startsWith('http')) {
        const clean = decodeURIComponent(paramUrl.trim());
        setGoogleSheetsUrl(clean);
        return clean;
      }
    }

    const saved =
      localStorage.getItem('ATLAS_DIAG_SHEETS_CONFIG') ||
      localStorage.getItem('ATLAS_DIAG_CLOUD_CONFIG');
    if (saved) {
      const parsed = JSON.parse(saved);
      const current = String(parsed.webAppUrl || parsed.customEndpoint || '').trim();
      // Auto-migrate any outdated or deprecated Apps Script deployment URLs directly to the master URL
      if (current.startsWith('http') && current.includes('macros/s/')) {
        if (!current.includes('AKfycbx7lf5tjL1_kmqGMmw2tpwaR33geHoCQECxG6tkwEAXcyBnaiu73wvOpQawusAZ8HE')) {
          setGoogleSheetsUrl(EMBEDDED_GOOGLE_SHEETS_URL);
          return EMBEDDED_GOOGLE_SHEETS_URL;
        }
        return current;
      }
    }
  } catch {}
  return EMBEDDED_GOOGLE_SHEETS_URL;
};

export interface SyncPayload {
  action:
    | 'AUTHENTICATE_STAFF'
    | 'PATIENT_LOOKUP'
    | 'TEST_CONNECTION'
    | 'INITIALIZE_SHEETS'
    | 'CREATE_ORDER'
    | 'SYNC_ORDER'
    | 'UPDATE_ORDER'
    | 'UPDATE_ORDER_PAYMENT'
    | 'DELETE_ORDER'
    | 'REQUEST_DELETE_ORDER'
    | 'REJECT_DELETE_ORDER'
    | 'ADD_EXPENSE'
    | 'SYNC_EXPENSE'
    | 'DELETE_EXPENSE'
    | 'SYNC_REFERRAL'
    | 'DELETE_REFERRAL'
    | 'SCHEDULE_APPOINTMENT'
    | 'SYNC_APPOINTMENT'
    | 'DELETE_APPOINTMENT'
    | 'SYNC_PATIENT'
    | 'DELETE_PATIENT'
    | 'SYNC_STAFF'
    | 'DELETE_STAFF'
    | 'SYNC_DOCTOR_ROSTER'
    | 'DELETE_DOCTOR_ROSTER'
    | 'SYNC_REPORT'
    | 'SAVE_REPORT'
    | 'AUTHORIZE_REPORT'
    | 'DELETE_TEST'
    | 'DELETE_ATTENDANCE'
    | 'SYNC_STAFF_ATTENDANCE'
    | 'SYNC_TEST_CATALOG'
    | 'UPDATE_TEST_PRICE'
    | 'SYNC_ACTIVITY'
    | 'FULL_BACKUP'
    | 'SYNC_ALL_DATA'
    | 'REPAIR_ORDER_COLUMNS'
    | 'REPAIR_ORDER_SEQUENCES'
    | 'PURGE_DUPLICATE_ORDERS'
    | 'PURGE_DUPLICATES'
    | 'CLEAR_ALL_DATA_EXCEPT_TESTS';
  token?: string;
  password?: string;
  query?: string;
  actor?: string;
  centerCode?: string;
  isUpdate?: boolean;
  reason?: string;
  requestedBy?: string;
  orderId?: string;
  invoiceNumber?: string;
  barcode?: string;
  patientId?: string;
  uhid?: string;
  name?: string;
  phone?: string;
  username?: string;
  email?: string;
  code?: string;
  logId?: string;
  testId?: string;
  receiptNo?: string;
  voucherNo?: string;
  expenseId?: string;
  appointmentId?: string;
  staffId?: string;
  doctorId?: string;
  rosterDoctorId?: string;
  referrerId?: string;
  deletedOrderIds?: string[];
  deletedPatientIds?: string[];
  deletedExpenseIds?: string[];
  deletedAppointmentIds?: string[];
  deletedStaffIds?: string[];
  deletedDoctorRosterIds?: string[];
  deletedDoctorIds?: string[];
  deletedTestIds?: string[];
  deletedAttendanceIds?: string[];
  order?: DiagnosticOrder;
  orders?: DiagnosticOrder[];
  patient?: Patient;
  patients?: Patient[];
  expense?: OperatingExpense;
  expenses?: OperatingExpense[];
  doctor?: ReferringDoctor;
  doctors?: ReferringDoctor[];
  referrers?: ReferringDoctor[];
  appointment?: PatientAppointment;
  appointments?: PatientAppointment[];
  staff?: StaffEmployee;
  staffList?: StaffEmployee[];
  doctorRoster?: DoctorRosterItem[];
  rosterDoctor?: DoctorRosterItem;
  report?: DiagnosticReport;
  reports?: DiagnosticReport[];
  test?: DiagnosticTestItem;
  tests?: DiagnosticTestItem[];
  activity?: any;
  attendanceLog?: any;
}

export interface SyncResult {
  success: boolean;
  verified?: boolean;
  message: string;
  timestamp: string;
  data?: any;
}

/**
 * Universal, bulletproof POST dispatcher to Google Apps Script Web App.
 * Uses 'text/plain;charset=utf-8' (a CORS-safelisted request-header) to prevent browser preflight errors,
 * with automatic fallback to no-cors mode for seamless delivery across all browsers and devices.
 */
const forwardSyncResult = (
  res: SyncResult,
  successMessage: string,
  failureMessage: string
): SyncResult => ({
  success: res.success,
  verified: res.verified,
  message: res.success ? (res.message || successMessage) : (res.message || failureMessage),
  timestamp: res.timestamp || new Date().toISOString(),
  data: res.data
});

export const postToGoogleAppsScript = async (payload: SyncPayload): Promise<SyncResult> => {
  const url = getGoogleSheetsUrl();
  const activeToken = getAuthSessionToken();
  const enrichedPayload: SyncPayload =
    payload.token || !activeToken || payload.action === 'AUTHENTICATE_STAFF' || payload.action === 'PATIENT_LOOKUP'
      ? payload
      : { ...payload, token: activeToken };
  const body = JSON.stringify(enrichedPayload);
  const allowNoCorsFallback =
    payload.action !== 'AUTHENTICATE_STAFF' && payload.action !== 'PATIENT_LOOKUP';

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      success: false,
      verified: false,
      message: 'Device is offline. Queued for Google Sheets synchronization.',
      timestamp: new Date().toISOString()
    };
  }

  const maxAttempts = payload.action === 'SYNC_ACTIVITY' ? 1 : 3;
  let lastErrorMsg = '';

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    // 1. Try standard CORS fetch with text/plain (CORS-safelisted header, avoids OPTIONS preflight)
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body
      });
      if (res.ok) {
        const rawText = await res.text();
        try {
          const json = JSON.parse(rawText);
          if (json?.code === 'LOCK_TIMEOUT' && attempt < maxAttempts) {
            lastErrorMsg = json?.message || 'LOCK_TIMEOUT';
            await new Promise(r => setTimeout(r, 650 * attempt + Math.floor(Math.random() * 250)));
            continue;
          }
          const ok = Boolean(json && (json.status === 'SUCCESS' || (!json.status && json.error === undefined)));
          return {
            success: ok,
            verified: ok,
            message: json?.message || (ok ? 'Synchronized successfully with Google Sheets' : 'Google Sheets backend returned an error'),
            timestamp: new Date().toISOString(),
            data: json
          };
        } catch {
          // Apps Script returns HTTP 200 HTML when it crashes or hits quota — never treat HTML as success
          return {
            success: false,
            verified: false,
            message: 'Invalid/HTML error response received from Google Sheets backend',
            timestamp: new Date().toISOString()
          };
        }
      }
      if ((res.status === 429 || res.status >= 500) && attempt < maxAttempts) {
        lastErrorMsg = `HTTP ${res.status}`;
        await new Promise(r => setTimeout(r, 650 * attempt));
        continue;
      }
      return {
        success: false,
        verified: false,
        message: `Google Sheets responded with HTTP ${res.status}`,
        timestamp: new Date().toISOString()
      };
    } catch (networkOrCorsErr: any) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return {
          success: false,
          verified: false,
          message: 'Network disconnected during Google Sheets sync',
          timestamp: new Date().toISOString()
        };
      }
      // 2. If browser CORS redirect policy triggers error on read while online, fallback to mode: 'no-cors' on final attempt
      if (attempt < maxAttempts) {
        lastErrorMsg = networkOrCorsErr?.message || 'Network error';
        await new Promise(r => setTimeout(r, 500 * attempt));
        continue;
      }
      if (!allowNoCorsFallback) {
        return {
          success: false,
          verified: false,
          message: networkOrCorsErr?.message || 'Unable to verify response from authentication server.',
          timestamp: new Date().toISOString()
        };
      }
      try {
        await fetch(url, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body
        });
        return {
          success: true,
          verified: false,
          message: 'Payload dispatched to Google Sheets (unverified CORS fallback)',
          timestamp: new Date().toISOString()
        };
      } catch (fallbackErr: any) {
        return {
          success: false,
          verified: false,
          message: fallbackErr?.message || lastErrorMsg || networkOrCorsErr?.message || 'Failed to dispatch to Google Sheets',
          timestamp: new Date().toISOString()
        };
      }
    }
  }

  return {
    success: false,
    verified: false,
    message: lastErrorMsg || 'Google Sheets sync failed after retries',
    timestamp: new Date().toISOString()
  };
};

export const testGoogleAppsScriptConnection = async (): Promise<SyncResult> => {
  try {
    const res = await postToGoogleAppsScript({ action: 'TEST_CONNECTION' });
    return forwardSyncResult(
      res,
      'Connected to Google Spreadsheet! Webhook responded successfully.',
      'Failed to connect to Google Apps Script Web App.'
    );
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || 'Failed to connect to Google Apps Script Web App.',
      timestamp: new Date().toISOString()
    };
  }
};

export const initializeGoogleSheetsTables = async (): Promise<SyncResult> => {
  try {
    const res = await postToGoogleAppsScript({ action: 'INITIALIZE_SHEETS' });
    return forwardSyncResult(
      res,
      'Initialized Master_Test_Catalog, Orders, Expenses, Referrals, Appointments, Staff & Doctor Roster sheets in Google Sheets!',
      'Failed to initialize sheets.'
    );
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || 'Failed to initialize sheets.',
      timestamp: new Date().toISOString()
    };
  }
};

/**
 * Ensures a patient object always has a combined full name with title
 * (e.g. "Mr. Ramesh Kumar" or "Mrs. Ekta") before uploading to Google Sheets.
 */
export const ensureCombinedPatientName = (patient?: Patient | null): Patient | undefined => {
  if (!patient) return undefined;
  const p = { ...patient };
  const title = (p.title || '').trim();
  const first = (p.firstName || '').trim();
  const last = (p.lastName || '').trim();

  // If first name exists, combine title, first name, and last name into p.name
  if (first) {
    p.name = [title, first, last].filter(Boolean).join(' ').trim();
  } else if (p.name) {
    p.name = p.name.trim();
  }
  return p;
};

export const syncOrderToGoogleSheets = async (
  order: DiagnosticOrder,
  centerCode: string,
  isUpdate: boolean = false
): Promise<SyncResult> => {
  try {
    const orderToSync = { ...order };
    if (orderToSync.patient) {
      orderToSync.patient = ensureCombinedPatientName(orderToSync.patient)!;
    }

    // If Split Payment, encode the exact cash and online breakdown into paymentMode string
    // e.g. "Split: Cash ₹1000 + UPI ₹2000" so Google Sheets stores the exact amounts in the Payment Mode cell!
    const isSplit = orderToSync.paymentMode === 'Split Payment' || String(orderToSync.paymentMode || '').toLowerCase().includes('split');
    if (isSplit && orderToSync.splitPaymentDetails) {
      const c = Number(orderToSync.splitPaymentDetails.cashAmount) || 0;
      const u = Number(orderToSync.splitPaymentDetails.onlineAmount) || 0;
      const oMode = orderToSync.splitPaymentDetails.onlineMode || 'UPI / QR';
      (orderToSync as any).paymentMode = `Split: Cash ₹${c} + ${oMode} ₹${u}`;
    }

    // Keep doctor and beneficiary clean and separated - do not append "| Ben: ..." into doctor name
    const res = await postToGoogleAppsScript({
      action: 'CREATE_ORDER',
      centerCode,
      order: orderToSync,
      isUpdate: isUpdate || Boolean((order as any).isUpdate)
    });
    return forwardSyncResult(
      res,
      `Order #${order.invoiceNumber} recorded into Google Sheet [Orders_${centerCode}]`,
      `Failed to sync Order #${order.invoiceNumber} to Google Sheets`
    );
  } catch (err: any) {
    return {
      success: false,
      message: `Google Sheets sync error: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};

export const syncExpenseToGoogleSheets = async (
  expense: OperatingExpense
): Promise<SyncResult> => {
  try {
    const res = await postToGoogleAppsScript({
      action: 'ADD_EXPENSE',
      expense
    });
    return forwardSyncResult(
      res,
      `Expense voucher #${expense.receiptNo || expense.id} (${expense.paymentMode}) synced to Google Sheets`,
      `Failed to sync expense #${expense.receiptNo || expense.id}`
    );
  } catch (err: any) {
    return {
      success: false,
      message: `Google Sheets expense sync error: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};

export const syncReferringDoctorToGoogleSheets = async (
  doctor: ReferringDoctor
): Promise<SyncResult> => {
  try {
    const res = await postToGoogleAppsScript({
      action: 'SYNC_REFERRAL',
      doctor
    });
    return forwardSyncResult(
      res,
      `Doctor ${doctor.name} synced to Referring_Doctors_Master`,
      `Failed to sync doctor ${doctor.name}`
    );
  } catch (err: any) {
    return {
      success: false,
      message: `Doctor sync error: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};

export const syncAppointmentToGoogleSheets = async (
  appointment: PatientAppointment
): Promise<SyncResult> => {
  try {
    const res = await postToGoogleAppsScript({
      action: 'SCHEDULE_APPOINTMENT',
      appointment
    });
    return forwardSyncResult(
      res,
      `Appointment #${appointment.id} synced to Appointments_Master`,
      `Failed to sync appointment #${appointment.id}`
    );
  } catch (err: any) {
    return {
      success: false,
      message: `Appointment sync error: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};

export const syncPatientToGoogleSheets = async (
  patient: Patient
): Promise<SyncResult> => {
  try {
    const patientToSync = ensureCombinedPatientName(patient) || patient;
    const res = await postToGoogleAppsScript({
      action: 'SYNC_PATIENT',
      patient: patientToSync
    });
    return forwardSyncResult(
      res,
      `Patient ${patientToSync.name} (${patientToSync.id}) synced to Patients_Master`,
      `Failed to sync patient ${patientToSync.name}`
    );
  } catch (err: any) {
    return {
      success: false,
      message: `Patient sync error: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};

export const syncStaffToGoogleSheets = async (
  staff: StaffEmployee
): Promise<SyncResult> => {
  try {
    const res = await postToGoogleAppsScript({
      action: 'SYNC_STAFF',
      staff
    });
    return forwardSyncResult(
      res,
      `Staff member ${staff.name} synced to Staff_Employees_Master`,
      `Failed to sync staff ${staff.name}`
    );
  } catch (err: any) {
    return {
      success: false,
      message: `Staff sync error: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};

export const syncDoctorRosterToGoogleSheets = async (
  doctor: DoctorRosterItem
): Promise<SyncResult> => {
  try {
    const res = await postToGoogleAppsScript({
      action: 'SYNC_DOCTOR_ROSTER',
      rosterDoctor: doctor
    });
    return forwardSyncResult(
      res,
      `Doctor ${doctor.name} synced to Doctor_Roster_Master`,
      `Failed to sync doctor roster ${doctor.name}`
    );
  } catch (err: any) {
    return {
      success: false,
      message: `Doctor roster sync error: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};

export const sanitizeReportForCloud = (report: DiagnosticReport): DiagnosticReport => {
  const clean: DiagnosticReport = { ...report };
  if (clean.doctorSignatureUrl?.startsWith('data:') && clean.doctorSignatureUrl.length > 18000) {
    delete clean.doctorSignatureUrl;
  }
  if (clean.doctorSealUrl?.startsWith('data:') && clean.doctorSealUrl.length > 18000) {
    delete clean.doctorSealUrl;
  }
  if (Array.isArray(clean.attachments)) {
    clean.attachments = clean.attachments.map(att =>
      att?.url?.startsWith('data:') && att.url.length > 4000
        ? { ...att, url: '' }
        : att
    );
  }
  return clean;
};

export const syncReportToGoogleSheets = async (
  report: DiagnosticReport
): Promise<SyncResult> => {
  try {
    const cleanReport = sanitizeReportForCloud(report);
    const res = await postToGoogleAppsScript({
      action: 'SYNC_REPORT',
      report: cleanReport
    });
    return forwardSyncResult(
      res,
      `Report #${report.id} (${report.testName}) synced to Reports_Master`,
      `Failed to sync report #${report.id}`
    );
  } catch (err: any) {
    return {
      success: false,
      message: `Report sync error: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};

export const syncFullTestCatalogToGoogleSheets = async (
  tests: DiagnosticTestItem[]
): Promise<SyncResult> => {
  try {
    const res = await postToGoogleAppsScript({
      action: 'SYNC_TEST_CATALOG',
      tests
    });
    return forwardSyncResult(
      res,
      `Successfully synchronized ${tests.length} tests and price lists to Google Sheet [Master_Test_Catalog]`,
      'Failed to push test catalog to Google Sheets'
    );
  } catch (err: any) {
    return {
      success: false,
      message: `Failed to push test catalog to Google Sheets: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};



export const syncStaffAttendanceToGoogleSheets = async (
  log: any
): Promise<SyncResult> => {
  try {
    const res = await postToGoogleAppsScript({
      action: 'SYNC_STAFF_ATTENDANCE',
      attendanceLog: log
    });
    return forwardSyncResult(
      res,
      'Staff attendance session synced to Google Sheets',
      'Failed to push staff attendance to Google Sheets'
    );
  } catch (err: any) {
    return {
      success: false,
      message: 'Failed to push staff attendance to Google Sheets: ' + (err?.message || err),
      timestamp: new Date().toISOString()
    };
  }
};

export const syncActivityLogToGoogleSheets = async (
  activity: any
): Promise<SyncResult> => {
  try {
    const res = await postToGoogleAppsScript({
      action: 'SYNC_ACTIVITY',
      activity
    });
    return forwardSyncResult(res, 'Activity logged to Google Sheets', 'Failed to log activity to Google Sheets');
  } catch (err: any) {
    return {
      success: false,
      message: `Failed to push activity to Google Sheets: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};

export const updateTestPriceInGoogleSheets = async (
  test: DiagnosticTestItem
): Promise<SyncResult> => {
  try {
    const res = await postToGoogleAppsScript({
      action: 'UPDATE_TEST_PRICE',
      test
    });
    return forwardSyncResult(
      res,
      `Updated test "${test.name}" price (₹${test.price}) in Google Sheets`,
      `Failed to update test "${test.name}" price`
    );
  } catch (err: any) {
    return {
      success: false,
      message: `Failed to update test price in Google Sheets: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};

export const fetchTestsFromGoogleSheets = async (): Promise<{
  success: boolean;
  tests?: DiagnosticTestItem[];
  message: string;
}> => {
  try {
    const url = getGoogleSheetsUrl();
    const response = await fetch(`${url}?action=GET_TESTS`, {
      method: 'GET'
    });

    if (!response.ok) {
      throw new Error(`HTTP Error ${response.status}`);
    }

    const data = await response.json();
    if (data.status === 'SUCCESS' && Array.isArray(data.tests) && data.tests.length > 0) {
      return {
        success: true,
        tests: data.tests,
        message: `Successfully loaded ${data.tests.length} tests and live prices from Google Sheets`
      };
    }

    return {
      success: false,
      message:
        data.status === 'EMPTY'
          ? 'Master_Test_Catalog in Google Sheets is currently empty.'
          : 'No tests found in Google Sheets.'
    };
  } catch (err: any) {
    return {
      success: false,
      message: `Could not fetch live rates from Google Sheets: ${err.message}. Using offline catalog.`
    };
  }
};

export interface ServerAuthResult {
  success: boolean;
  user?: AuthUser;
  token?: string;
  offline?: boolean;
  message: string;
}

/**
 * Authenticates staff against the Google Apps Script backend and receives a signed session token.
 */
export const authenticateStaffWithGoogleSheets = async (
  username: string,
  password: string
): Promise<ServerAuthResult> => {
  try {
    const res = await postToGoogleAppsScript({
      action: 'AUTHENTICATE_STAFF',
      username: username.trim(),
      password: password.trim()
    });
    if (res.success && res.data?.token && res.data?.user) {
      setAuthSessionToken(res.data.token);
      return {
        success: true,
        token: res.data.token,
        user: { ...res.data.user, sessionToken: res.data.token },
        message: 'Authenticated successfully.'
      };
    }
    const networkFailure = !res.data && (res.message.includes('offline') || res.message.includes('Failed to fetch') || res.message.includes('Unable to verify'));
    return {
      success: false,
      offline: networkFailure,
      message: res.message || 'Invalid username or password.'
    };
  } catch (err: any) {
    return {
      success: false,
      offline: true,
      message: err?.message || 'Network error while verifying credentials.'
    };
  }
};

export interface PatientLookupResult {
  success: boolean;
  orders: DiagnosticOrder[];
  reports: DiagnosticReport[];
  message: string;
}

/**
 * Queries verified patient reports on the server using exact UHID/Bill ID + registered 10-digit mobile.
 */
export const lookupPatientReportsInGoogleSheets = async (
  query: string,
  phone: string
): Promise<PatientLookupResult> => {
  try {
    const res = await postToGoogleAppsScript({
      action: 'PATIENT_LOOKUP',
      query: query.trim(),
      phone: phone.trim()
    });
    if (res.success && res.data) {
      return {
        success: true,
        orders: Array.isArray(res.data.orders) ? res.data.orders : [],
        reports: Array.isArray(res.data.reports) ? res.data.reports : [],
        message: res.message || 'Patient records retrieved.'
      };
    }
    return {
      success: false,
      orders: [],
      reports: [],
      message: res.message || 'No matching patient records found.'
    };
  } catch (err: any) {
    return {
      success: false,
      orders: [],
      reports: [],
      message: err?.message || 'Unable to verify patient record online.'
    };
  }
};

export interface FetchDataResult {
  success: boolean;
  unauthorized?: boolean;
  orders?: DiagnosticOrder[];
  patients?: Patient[];
  expenses?: OperatingExpense[];
  doctors?: ReferringDoctor[];
  appointments?: PatientAppointment[];
  staff?: StaffEmployee[];
  doctorRoster?: DoctorRosterItem[];
  reports?: DiagnosticReport[];
  deletedOrderIds?: string[];
  deletedPatientIds?: string[];
  deletedExpenseIds?: string[];
  deletedAppointmentIds?: string[];
  deletedStaffIds?: string[];
  deletedRosterIds?: string[];
  deletedDoctorIds?: string[];
  pendingDeleteOrders?: Array<{
    id?: string;
    invoiceNumber?: string;
    barcode?: string;
    reason?: string;
    requestedBy?: string;
    requestedAt?: string;
  }>;
  count?: number;
  message: string;
}

/**
 * Fetches all orders, patients, expenses, doctors, appointments, staff & roster recorded in Google Sheets
 */
export const fetchOrdersAndDataFromGoogleSheets = async (
  tokenOverride?: string
): Promise<FetchDataResult> => {
  try {
    const token = tokenOverride || getAuthSessionToken();
    if (!token) {
      return {
        success: false,
        unauthorized: true,
        message: 'Active authenticated staff session required before loading clinical records.'
      };
    }
    const url = getGoogleSheetsUrl();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 45000);

    const response = await fetch(`${url}?action=GET_ALL_DATA&token=${encodeURIComponent(token)}&_t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP Error ${response.status}`);
    }

    const data = await response.json();
    if (data.status === 'SUCCESS') {
      return {
        success: true,
        orders: Array.isArray(data.orders) ? data.orders : [],
        patients: Array.isArray(data.patients) ? data.patients : [],
        expenses: Array.isArray(data.expenses) ? data.expenses : [],
        doctors: Array.isArray(data.doctors) ? data.doctors : [],
        appointments: Array.isArray(data.appointments) ? data.appointments : [],
        staff: Array.isArray(data.staff) ? data.staff : [],
        doctorRoster: Array.isArray(data.doctorRoster) ? data.doctorRoster : [],
        reports: Array.isArray(data.reports) ? data.reports : undefined,
        deletedOrderIds: Array.isArray(data.deletedOrderIds) ? data.deletedOrderIds : [],
        deletedPatientIds: Array.isArray(data.deletedPatientIds) ? data.deletedPatientIds : [],
        deletedExpenseIds: Array.isArray(data.deletedExpenseIds) ? data.deletedExpenseIds : [],
        deletedAppointmentIds: Array.isArray(data.deletedAppointmentIds) ? data.deletedAppointmentIds : [],
        deletedStaffIds: Array.isArray(data.deletedStaffIds) ? data.deletedStaffIds : [],
        deletedRosterIds: Array.isArray(data.deletedRosterIds) ? data.deletedRosterIds : [],
        deletedDoctorIds: Array.isArray(data.deletedDoctorIds) ? data.deletedDoctorIds : [],
        pendingDeleteOrders: Array.isArray(data.pendingDeleteOrders) ? data.pendingDeleteOrders : [],
        count: data.count || (data.orders ? data.orders.length : 0),
        message:
          data.message ||
          `Loaded ${data.orders ? data.orders.length : 0} orders & all entities from Google Sheets`
      };
    }

    return {
      success: false,
      unauthorized: data.code === 'UNAUTHORIZED',
      message: data.message || 'No records returned from Google Sheets.'
    };
  } catch (err: any) {
    return {
      success: false,
      message: `Could not fetch records from Google Sheets: ${err?.message || 'Network error'}`
    };
  }
};

export const fetchAuditLogsFromGoogleSheets = async (
  tokenOverride?: string
): Promise<{ success: boolean; activities: ActivityLogItem[]; message?: string }> => {
  try {
    const token = tokenOverride || getAuthSessionToken();
    if (!token) {
      return { success: false, activities: [], message: 'Authentication required' };
    }
    const url = getGoogleSheetsUrl();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);
    const response = await fetch(
      `${url}?action=GET_AUDIT_LOGS&token=${encodeURIComponent(token)}&_t=${Date.now()}`,
      { method: 'GET', cache: 'no-store', signal: controller.signal }
    );
    clearTimeout(timeoutId);
    if (!response.ok) {
      throw new Error(`HTTP Error ${response.status}`);
    }
    const data = await response.json();
    if (data.status === 'SUCCESS' && Array.isArray(data.activities)) {
      return {
        success: true,
        activities: data.activities
          .filter((a: any) => a && (a.id || a.details))
          .map((a: any) => ({
            id: String(a.id || `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
            timestamp: String(a.timestamp || new Date().toISOString()),
            actionType: a.actionType || 'SYNC_PERFORMED',
            actorName: String(a.actorName || 'System Operator'),
            actorRole: a.actorRole || 'RECEPTIONIST',
            centerId: String(a.centerId || ''),
            centerCode: String(a.centerCode || 'ATL-MAIN'),
            details: String(a.details || '')
          }))
      };
    }
    return { success: false, activities: [], message: data?.message || 'No audit logs returned' };
  } catch (err: any) {
    return { success: false, activities: [], message: err?.message || 'Failed to fetch audit logs' };
  }
};

export const deleteDoctorRosterFromGoogleSheets = async (
  doctorId: string,
  name?: string,
  phone?: string
): Promise<SyncResult> => {
  try {
    const res = await postToGoogleAppsScript({
      action: 'DELETE_DOCTOR_ROSTER',
      doctorId,
      rosterDoctorId: doctorId,
      name,
      phone
    });
    return forwardSyncResult(
      res,
      `Doctor ${name || doctorId} deleted from Google Sheets Doctor Roster`,
      `Failed to delete doctor ${name || doctorId}`
    );
  } catch (err: any) {
    return {
      success: false,
      message: `Failed to delete doctor from roster: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};

export const deleteAppointmentFromGoogleSheets = async (
  appointmentId: string,
  patientPhone?: string,
  patientName?: string
): Promise<SyncResult> => {
  try {
    const res = await postToGoogleAppsScript({
      action: 'DELETE_APPOINTMENT',
      appointmentId,
      phone: patientPhone,
      name: patientName
    });
    return forwardSyncResult(
      res,
      `Appointment #${appointmentId} deleted from Google Sheets`,
      `Failed to delete appointment #${appointmentId}`
    );
  } catch (err: any) {
    return {
      success: false,
      message: `Failed to delete appointment: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};

export const deleteStaffFromGoogleSheets = async (
  staffId: string,
  username?: string,
  phone?: string,
  email?: string
): Promise<SyncResult> => {
  try {
    const res = await postToGoogleAppsScript({
      action: 'DELETE_STAFF',
      staffId,
      username,
      phone,
      email
    });
    return forwardSyncResult(
      res,
      `Staff member ${username || staffId} deleted from Google Sheets`,
      `Failed to delete staff ${username || staffId}`
    );
  } catch (err: any) {
    return {
      success: false,
      message: `Failed to delete staff: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};

export const deleteOrderFromGoogleSheets = async (
  orderId: string,
  invoiceNumber?: string,
  centerCode?: string,
  barcode?: string
): Promise<SyncResult> => {
  try {
    const res = await postToGoogleAppsScript({
      action: 'DELETE_ORDER',
      orderId,
      invoiceNumber,
      centerCode,
      barcode
    });
    return forwardSyncResult(
      res,
      `Order #${invoiceNumber || orderId} deleted from Google Sheets`,
      `Failed to delete Order #${invoiceNumber || orderId}`
    );
  } catch (err: any) {
    return {
      success: false,
      message: `Failed to delete order: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};

export const requestDeleteOrderInGoogleSheets = async (
  orderId: string,
  invoiceNumber?: string,
  barcode?: string,
  reason?: string,
  requestedBy?: string
): Promise<SyncResult> => {
  try {
    const res = await postToGoogleAppsScript({
      action: 'REQUEST_DELETE_ORDER',
      orderId,
      invoiceNumber,
      barcode,
      reason,
      requestedBy
    });
    return forwardSyncResult(
      res,
      `Deletion request for Order #${invoiceNumber || orderId} recorded`,
      `Failed to record deletion request for Order #${invoiceNumber || orderId}`
    );
  } catch (err: any) {
    return {
      success: false,
      message: `Failed to request order deletion: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};

export const rejectDeleteOrderInGoogleSheets = async (
  orderId: string,
  invoiceNumber?: string,
  barcode?: string
): Promise<SyncResult> => {
  try {
    const res = await postToGoogleAppsScript({
      action: 'REJECT_DELETE_ORDER',
      orderId,
      invoiceNumber,
      barcode
    });
    return forwardSyncResult(
      res,
      `Deletion request cleared for Order #${invoiceNumber || orderId}`,
      `Failed to reject order deletion`
    );
  } catch (err: any) {
    return {
      success: false,
      message: `Failed to clear pending delete: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};

export const deletePatientFromGoogleSheets = async (
  patientId: string,
  uhid?: string,
  phone?: string,
  name?: string
): Promise<SyncResult> => {
  try {
    const res = await postToGoogleAppsScript({
      action: 'DELETE_PATIENT',
      patientId,
      uhid,
      phone,
      name
    });
    return forwardSyncResult(
      res,
      `Patient #${uhid || patientId} deleted from Google Sheets`,
      `Failed to delete Patient #${uhid || patientId}`
    );
  } catch (err: any) {
    return {
      success: false,
      message: `Failed to delete patient: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};

export const deleteExpenseFromGoogleSheets = async (
  expenseId: string,
  receiptNo?: string
): Promise<SyncResult> => {
  try {
    const res = await postToGoogleAppsScript({
      action: 'DELETE_EXPENSE',
      expenseId,
      receiptNo
    });
    return forwardSyncResult(
      res,
      `Expense #${receiptNo || expenseId} deleted from Google Sheets`,
      `Failed to delete Expense #${receiptNo || expenseId}`
    );
  } catch (err: any) {
    return {
      success: false,
      message: `Failed to delete expense: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};

export const deleteReferringDoctorFromGoogleSheets = async (
  doctorId: string,
  name?: string,
  phone?: string
): Promise<SyncResult> => {
  try {
    const res = await postToGoogleAppsScript({
      action: 'DELETE_REFERRAL',
      doctorId,
      name,
      phone
    });
    return forwardSyncResult(
      res,
      `Referring doctor ${name || doctorId} deleted from Google Sheets`,
      `Failed to delete referring doctor ${name || doctorId}`
    );
  } catch (err: any) {
    return {
      success: false,
      message: `Failed to delete referring doctor: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};

export const deleteTestFromGoogleSheets = async (
  testId: string,
  name?: string,
  code?: string
): Promise<SyncResult> => {
  try {
    const res = await postToGoogleAppsScript({
      action: 'DELETE_TEST',
      testId,
      name,
      code
    });
    return forwardSyncResult(
      res,
      `Test ${name || testId} deleted from Google Sheets Master Catalog`,
      `Failed to delete test ${name || testId}`
    );
  } catch (err: any) {
    return {
      success: false,
      message: `Failed to delete test: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};

export const deleteAttendanceFromGoogleSheets = async (
  logId: string
): Promise<SyncResult> => {
  try {
    const res = await postToGoogleAppsScript({
      action: 'DELETE_ATTENDANCE',
      logId
    });
    return forwardSyncResult(
      res,
      `Attendance record #${logId} deleted from Google Sheets`,
      `Failed to delete attendance #${logId}`
    );
  } catch (err: any) {
    return {
      success: false,
      message: `Failed to delete attendance: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};

export const syncFullBackupToGoogleSheets = async (
  orders: DiagnosticOrder[],
  expenses: OperatingExpense[],
  tests?: DiagnosticTestItem[],
  patients?: Patient[],
  referrers?: ReferringDoctor[],
  appointments?: PatientAppointment[],
  staffList?: StaffEmployee[],
  doctorRoster?: DoctorRosterItem[],
  deletedIds?: {
    orders?: string[];
    patients?: string[];
    expenses?: string[];
    appointments?: string[];
    staff?: string[];
    doctorRoster?: string[];
    doctors?: string[];
    tests?: string[];
    attendance?: string[];
  },
  reports?: DiagnosticReport[]
): Promise<SyncResult> => {
  try {
    const sanitizedOrders = (orders || []).map(o => {
      if (o.patient) {
        return { ...o, patient: ensureCombinedPatientName(o.patient)! };
      }
      return o;
    });
    const sanitizedPatients = patients ? patients.map(p => ensureCombinedPatientName(p)!) : undefined;

    const payload: SyncPayload = {
      action: 'FULL_BACKUP',
      orders: sanitizedOrders,
      expenses,
      tests,
      patients: sanitizedPatients,
      referrers,
      appointments,
      staffList,
      doctorRoster,
      reports: reports ? reports.map(sanitizeReportForCloud) : undefined,
      deletedOrderIds: deletedIds?.orders,
      deletedPatientIds: deletedIds?.patients,
      deletedExpenseIds: deletedIds?.expenses,
      deletedAppointmentIds: deletedIds?.appointments,
      deletedStaffIds: deletedIds?.staff,
      deletedDoctorRosterIds: deletedIds?.doctorRoster,
      deletedDoctorIds: deletedIds?.doctors,
      deletedTestIds: deletedIds?.tests,
      deletedAttendanceIds: deletedIds?.attendance
    };

    const res = await postToGoogleAppsScript(payload);

    return forwardSyncResult(
      res,
      `Full Multi-Device Backup synced to Google Sheets (${orders.length} orders, ${patients?.length || 0} patients, ${staffList?.length || 0} staff, ${doctorRoster?.length || 0} roster doctors)`,
      'Full backup sync to Google Sheets failed'
    );
  } catch (err: any) {
    return {
      success: false,
      message: `Sync failed: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};

export const repairOrderColumnsInGoogleSheets = async (): Promise<SyncResult> => {
  try {
    const res = await postToGoogleAppsScript({
      action: 'REPAIR_ORDER_COLUMNS'
    });
    return forwardSyncResult(
      res,
      'Successfully repaired shifted columns across all Google Sheets.',
      'Failed to repair Google Sheets columns'
    );
  } catch (err: any) {
    return {
      success: false,
      message: `Failed to repair Google Sheets columns: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};

export const purgeDuplicateOrdersInGoogleSheets = async (): Promise<SyncResult> => {
  try {
    const res = await postToGoogleAppsScript({
      action: 'PURGE_DUPLICATE_ORDERS'
    });
    return forwardSyncResult(
      res,
      'Successfully purged duplicate order rows directly from Google Sheets.',
      'Failed to purge duplicate orders in Google Sheets'
    );
  } catch (err: any) {
    return {
      success: false,
      message: `Failed to purge duplicate orders in Google Sheets: ${err.message}`,
      timestamp: new Date().toISOString()
    };
  }
};
