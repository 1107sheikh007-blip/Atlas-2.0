import { syncActivityLogToGoogleSheets, authenticateStaffWithGoogleSheets, lookupPatientReportsInGoogleSheets, setAuthSessionToken, getAuthSessionToken } from '../services/googleSheetsSync';
import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import {
  formatSafeDate,
  formatSafeTime,
  formatSafeDateTime,
  convert24To12HourTime,
  sanitizeOrderRecord,
  sanitizeOrdersCollection,
  parsePatientNameParts,
  getLocalYYYYMMDD,
  normalizeToYYYYMMDD,
  parseDateToISO,
  buildSafeISOFromLocalDateAndTime,
  getOrderPaymentSplit,
  sortOrdersChronologicallyDescending
} from '../utils/dateUtils';
import {
  getEffectiveCommissionRate,
  calculateOrderCommission
} from '../utils/entityMatching';
import { sanitizeClinicalHtml } from '../utils/htmlSanitizer';
import {
  UserRole,
  AuthUser,
  CenterBranch,
  ReferringDoctor,
  DiagnosticTestItem,
  Patient,
  DiagnosticOrder,
  DiagnosticReport,
  StaffEmployee,
  StaffPermissions,
  ReportAmendmentEntry,
  OperatingExpense,
  FinancialSummary,
  OrderStatus,
  PaymentMode,
  GoogleSheetsConfig,
  PendingDeletionItem,
  ActivityLogItem,
  StaffAttendanceLog,
  PatientAppointment,
  AppointmentStatus,
  DoctorRosterItem
} from '../types';
import {
  INITIAL_CENTERS,
  INITIAL_TESTS,
  resolveTestSubDepartment
} from '../data/initialData';
import {
  syncOrderToGoogleSheets,
  requestDeleteOrderInGoogleSheets,
  rejectDeleteOrderInGoogleSheets,
  syncExpenseToGoogleSheets,
  syncReferringDoctorToGoogleSheets,
  syncAppointmentToGoogleSheets,
  syncPatientToGoogleSheets,
  syncStaffToGoogleSheets,
  syncStaffAttendanceToGoogleSheets,
  syncDoctorRosterToGoogleSheets,
  syncReportToGoogleSheets,
  deleteDoctorRosterFromGoogleSheets,
  deleteAppointmentFromGoogleSheets,
  deleteStaffFromGoogleSheets,
  deleteOrderFromGoogleSheets,
  deletePatientFromGoogleSheets,
  deleteExpenseFromGoogleSheets,
  deleteReferringDoctorFromGoogleSheets,
  deleteTestFromGoogleSheets,
  deleteAttendanceFromGoogleSheets,
  syncFullTestCatalogToGoogleSheets,
  updateTestPriceInGoogleSheets,
  fetchTestsFromGoogleSheets,
  fetchOrdersAndDataFromGoogleSheets,
  fetchAuditLogsFromGoogleSheets,
  purgeDuplicateOrdersInGoogleSheets,
  syncFullBackupToGoogleSheets,
  setGoogleSheetsUrl,
  getGoogleSheetsUrl,
} from '../services/googleSheetsSync';

interface DiagnosticContextType {
  // Authentication & Session
  isAuthenticated: boolean;
  currentUser: AuthUser | null;
  login: (username: string, password: string) => Promise<{ success: boolean; error?: string }>;
  loginPatientPortal: (query: string, phone: string) => Promise<{ success: boolean; error?: string; orders?: DiagnosticOrder[]; reports?: DiagnosticReport[] }>;
  logout: () => void;
  hasPermission: (permission: keyof StaffPermissions) => boolean;

  // Current session & Staff Login
  currentRole: UserRole;
  setCurrentRole: (role: UserRole) => void;
  currentStaffId: string;
  setCurrentStaffId: (id: string) => void;
  currentStaff?: StaffEmployee;
  
  // Center & Multi-Center
  selectedCenter: CenterBranch;
  setSelectedCenter: (center: CenterBranch) => void;
  centers: CenterBranch[];
  addCenter: (centerData: Omit<CenterBranch, 'id' | 'sheetName'>) => CenterBranch;
  isCenterLocked: boolean;
  
  // Catalogs & Test Manager
  tests: DiagnosticTestItem[];
  addTest: (test: Omit<DiagnosticTestItem, 'id'>) => void;
  updateTest: (id: string, updates: Partial<DiagnosticTestItem>) => void;
  deleteTest: (id: string) => void;
  syncCatalogToSheets: () => Promise<{ success: boolean; message: string }>;
  reloadCatalogFromSheets: () => Promise<{ success: boolean; message: string }>;
  
  // Referring Doctors & Approvals
  referrers: ReferringDoctor[];
  pendingReferrers: ReferringDoctor[];
  approvedReferrers: ReferringDoctor[];
  addReferringDoctor: (doc: Omit<ReferringDoctor, 'id' | 'totalReferralsCount' | 'totalRevenueGenerated' | 'totalCommissionEarned' | 'payoutPaid' | 'addedAt'>) => string;
  approveReferringDoctor: (id: string, commissionPct?: number, updatedFields?: Partial<ReferringDoctor>) => void;
  updateReferringDoctor: (id: string, updatedFields: Partial<ReferringDoctor>) => void;
  rejectReferringDoctor: (id: string) => void;
  deleteReferringDoctor?: (id: string) => void;
  updateDoctorCommission: (id: string, newPct: number) => void;
  recordDoctorPayout: (id: string, amount: number, options?: { mode?: string; notes?: string }) => void;
  sendWelcomeDoctorWhatsApp: (doctor: Partial<ReferringDoctor> & { name: string; phone: string }) => string;

  // Doctor Duty Roster & Clinical Operations
  doctorRoster: DoctorRosterItem[];
  addDoctorToRoster: (doctor: Omit<DoctorRosterItem, 'id'>) => DoctorRosterItem;
  updateDoctorRoster: (id: string, updates: Partial<DoctorRosterItem>) => void;
  deleteDoctorFromRoster: (id: string) => void;
  getDoctorWhatsAppUrl: (doctor: DoctorRosterItem, templateType?: string, customMessage?: string) => string;

  // Patients
  patients: Patient[];
  allPatients: Patient[];
  deletedPatientIds: string[];
  registerPatient: (patientData: Omit<Patient, 'id' | 'registeredAt'>) => Patient;
  updatePatient: (id: string, updates: Partial<Patient>) => void;
  deletePatient: (patientId: string) => Promise<void>;
  sendWelcomePatientWhatsApp: (patient: Patient) => string;

  // Orders / Bills (Filtered by active center for staff)
  orders: DiagnosticOrder[];
  allOrders: DiagnosticOrder[];
  purgeDuplicateOrders: () => Promise<{ removedCount: number; totalRemaining: number }>;
  createOrder: (orderData: {
    patientId: string;
    patient?: Patient;
    testIds: string[];
    referringDoctorId?: string;
    referringDoctorName?: string;
    commissionBeneficiaryId?: string;
    commissionBeneficiaryName?: string;
    newDoctorDetails?: {
      name: string;
      specialty: string;
      qualification?: string;
      hospital: string;
      phone: string;
      email: string;
      affiliationType?: 'SELF' | 'ORGANIZATION';
      organizationName?: string;
    };
    discountPct: number;
    discountReason?: string;
    paidAmount: number;
    paymentMode: PaymentMode;
    splitPaymentDetails?: {
      cashAmount: number;
      onlineAmount: number;
      onlineMode?: 'UPI / QR' | 'Card' | 'Bank Transfer';
    };
    appointmentDate?: string;
    appointmentTime?: string;
    notes?: string;
    patientStatusRemark?: string;
    hasMissedAppointment?: boolean;
    missedAppointmentNotes?: string;
    pcpndtDetails?: {
      indication?: string;
      lmpDate?: string;
      gravidaPara?: string;
      declarationSigned?: boolean;
      formFRef?: string;
    };
  }) => DiagnosticOrder;
  updateOrder: (orderId: string, updates: Partial<DiagnosticOrder>) => void;
  orderBeingEdited: DiagnosticOrder | null;
  startEditingOrder: (order: DiagnosticOrder) => void;
  cancelEditingOrder: () => void;
  updateOrderStatus: (orderId: string, newStatus: OrderStatus) => void;
  markSampleCollected: (orderId: string, staffName?: string) => void;
  rejectSample: (orderId: string, reason: string, staffName?: string) => void;
  markPaymentReceived: (orderId: string, additionalAmount: number, paymentMode: PaymentMode) => void;
  processOrderRefund: (orderId: string, refundAmount: number, refundReason: string, refundMode: PaymentMode) => void;
  
  // Deletion requests and Admin Approval Gate
  pendingDeletions: PendingDeletionItem[];
  requestDeleteOrder: (orderId: string, reason?: string) => void;
  approveDeleteOrder: (orderId: string) => void;
  rejectDeleteOrder: (orderId: string) => void;

  requestDeletePatient: (patientId: string, reason?: string) => void;
  approveDeletePatient: (patientId: string) => void;
  rejectDeletePatient: (patientId: string) => void;

  requestDeleteExpense: (expenseId: string, reason?: string) => void;
  approveDeleteExpense: (expenseId: string) => void;
  rejectDeleteExpense: (expenseId: string) => void;

  requestDeleteAppointment: (appointmentId: string, reason?: string) => void;
  approveDeleteAppointment: (appointmentId: string) => void;
  rejectDeleteAppointment: (appointmentId: string) => void;

  // Appointments Hub
  appointments: PatientAppointment[];
  allAppointments: PatientAppointment[];
  addAppointment: (appointment: Omit<PatientAppointment, 'id' | 'createdAt'>) => PatientAppointment;
  updateAppointment: (id: string, updates: Partial<PatientAppointment>) => void;
  updateAppointmentStatus: (id: string, status: AppointmentStatus, notes?: string) => void;
  deleteAppointment: (id: string) => void;

  // Diagnostic Reports
  reports: DiagnosticReport[];
  getReportsByOrderId: (orderId: string) => DiagnosticReport[];
  getReportByOrderId: (orderId: string, testId?: string) => DiagnosticReport | undefined;
  saveReportDraft: (reportData: Partial<DiagnosticReport> & { orderId: string; testId: string }) => DiagnosticReport;
  authorizeReport: (reportId: string, doctorDetails: { name: string; specialty: string; regNo: string; signatureUrl?: string; sealUrl?: string }) => { success: boolean; error?: string };
  amendReport: (reportId: string, payload: { findingsHtml?: string; impression?: string; recommendations?: string; reason: string }) => { success: boolean; error?: string; report?: DiagnosticReport };
  dispatchReportViaWhatsApp: (orderId: string, patientPhone: string, testId?: string) => string;
  dispatchReportViaEmail: (orderId: string) => void;

  // Staff & Payroll
  staff: StaffEmployee[];
  addStaff: (employee: Omit<StaffEmployee, 'id'>) => void;
  deleteStaff?: (id: string) => void;
  updateStaffHours: (id: string, hoursToAdd: number) => void;
  updateStaffStatus: (id: string, status: StaffEmployee['status']) => void;
  updateStaffCredentials: (id: string, updates: Partial<Omit<StaffEmployee, 'id'>>) => void;
  sendWelcomeStaffWhatsApp: (staffMember: StaffEmployee) => string;
  forceLogoutStaff: (staffId: string) => void;
  deleteAttendanceLog: (logId: string) => void;

  // Activity Log & Attendance Tracker
  activities: ActivityLogItem[];
  clearActivities: () => void;
  logActivity: (actionType: ActivityLogItem['actionType'], details: string, metadata?: Record<string, any>, centerId?: string) => void;
  attendanceLogs: StaffAttendanceLog[];

  // Expenses & Accounts
  expenses: OperatingExpense[];
  allExpenses: OperatingExpense[];
  addExpense: (expense: Omit<OperatingExpense, 'id'>) => void;
  financialSummary: FinancialSummary;

  // Google Sheets Config
  googleSheetsConfig: GoogleSheetsConfig;
  updateGoogleSheetsUrl: (url: string) => void;

  // Selected state for active views
  activePatientUHID?: string;
  setActivePatientUHID: (uhid: string | undefined) => void;
  activeReferrerId?: string;
  setActiveReferrerId: (refId: string | undefined) => void;
  activeReportToView?: DiagnosticReport;
  setActiveReportToView: (report: DiagnosticReport | undefined) => void;

  // Utility to reset or seed demo data
  resetAllData: () => void;

  // Network & Offline Status
  isOnline: boolean;
  unsyncedOrdersCount: number;
  syncOfflineQueue: () => Promise<{ syncedCount: number; failedCount: number }>;
  pullOrdersFromGoogleSheets: (forceNotify?: boolean) => Promise<{ success: boolean; count: number; message: string }>;
  
  // Real-Time Multi-Device Cloud Sync
  lastCloudSyncTime: string;
  cloudSyncStatus: 'SYNCED' | 'SYNCING' | 'OFFLINE';
  syncWithGlobalCloud: (forceNotify?: boolean) => Promise<{ success: boolean; count: number; message: string }>;
  pushCurrentStateToCloud: (overrides?: any) => Promise<void>;
  triggerFullTwoWaySync: (forceNotify?: boolean) => Promise<{ success: boolean; message: string }>;
  triggerDebouncedFullBackupToSheets: (delayMs?: number) => void;
}

const DiagnosticContext = createContext<DiagnosticContextType | undefined>(undefined);

const STORAGE_PREFIX = 'ATLAS_DIAG_SHEET_HARDWIRED_V22_';
const AUTH_STORAGE_KEY = 'ATLAS_DIAGNOSTICS_AUTH_USER_V12';

export const normalizeDocNameKey = (name?: string) => {
  const raw = String(name || '')
    .toLowerCase()
    .replace(/^(dr\.?|doctor|mr\.?|mrs\.?|ms\.?)\s*/i, '')
    .replace(/[^a-z0-9]/g, '')
    .replace(/sh/g, 's')
    .trim();
  if (raw === 'galaxyhospital' || raw === 'galaxyhospitalkhajrana') return 'galaxyhospitalkhajrana';
    if (raw.includes('deepak') && (raw.includes('geeta') || raw.includes('gita'))) return 'deepakgitabhawan';
    if (raw.includes('irfan') && (raw.includes('thyro') || raw.includes('cear') || raw.includes('care'))) return 'irfanthyrocare';
    if (raw.includes('loyal') && raw.includes('multi')) return 'loyalmultispeciality';
    if (raw.includes('femida') || raw.includes('fehmida')) return 'femidaaasha';
  return raw;
};

export const deduplicateAndCleanReferrers = (list: ReferringDoctor[]): ReferringDoctor[] => {
  const result: ReferringDoctor[] = [];
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();

  for (const r of list) {
    if (!r || !r.name) continue;
    const idKey = String(r.id || '').trim().toLowerCase();
    const nameKey = normalizeDocNameKey(r.name);

    if (idKey && seenIds.has(idKey)) continue;
    if (nameKey && nameKey.length >= 3 && seenNames.has(nameKey)) continue;

    if (idKey) seenIds.add(idKey);
    if (nameKey && nameKey.length >= 3) seenNames.add(nameKey);

    // Sanitize specialty and qualification: remove 'Referral Partner' / 'Beneficiary Partner' badges
    let cleanSpecialty = (r.specialty || '').trim();
    if (cleanSpecialty.toLowerCase() === 'referral partner' || cleanSpecialty.toLowerCase() === 'beneficiary partner') {
      cleanSpecialty = '';
    }
    let cleanQual = (r.qualification || '').trim();
    if (cleanQual.toLowerCase() === 'beneficiary partner' || cleanQual.toLowerCase() === 'referral partner') {
      cleanQual = '';
    }

    result.push({
      ...r,
      specialty: cleanSpecialty,
      qualification: cleanQual
    });
  }
  return result;
};

// Auto-purge stale cached data from earlier builds if needed
try {
  if (!localStorage.getItem(`${STORAGE_PREFIX}INITIALIZED`)) {
    Object.keys(localStorage).forEach(k => {
      if (k.startsWith('ATLAS_DIAG_') && !k.startsWith(STORAGE_PREFIX) && k !== AUTH_STORAGE_KEY) {
        localStorage.removeItem(k);
      }
    });
    localStorage.setItem(`${STORAGE_PREFIX}INITIALIZED`, 'true');
  }
} catch (e) {
  console.warn(e);
}

export const synthesizeOrderActivity = (ord: DiagnosticOrder): ActivityLogItem => {
  const testNames = (ord.tests || []).map(t => t.name).join(', ') || 'Diagnostic Investigation';
  return {
    id: `act-ord-${ord.invoiceNumber || ord.id}`,
    timestamp: ord.createdAt || new Date().toISOString(),
    actionType: 'ORDER_CREATED',
    actorName: ord.createdByStaffName || 'Reception Desk',
    actorRole: 'RECEPTIONIST',
    centerId: ord.centerId || 'cnt-01',
    centerCode: ord.centerCode || 'ATL-MAIN',
    details: `Generated Bill #${ord.invoiceNumber} for ${ord.patient?.name || 'Patient'} (${testNames}) [₹${ord.totalAmount}] [Billed By: ${ord.createdByStaffName || 'Reception Desk'}] [Doctor: ${ord.referringDoctorName || 'Direct'}]`,
    metadata: {
      orderId: ord.id,
      invoiceNumber: ord.invoiceNumber,
      totalAmount: ord.totalAmount,
      paidAmount: ord.paidAmount,
      patientName: ord.patient?.name,
      doctorName: ord.referringDoctorName
    }
  };
};


/** Default permissions baseline by user role when individual overrides are absent. */
export const getDefaultRolePermissions = (role: UserRole): StaffPermissions => {
  switch (role) {
    case 'SUPER_ADMIN':
      return {
        canCreateInvoices: true,
        canCollectPayments: true,
        canProcessRefunds: true,
        canEditCatalog: true,
        canViewMISReports: true,
        canApproveDeletions: true,
        canManageStaff: true,
        canManageReferrals: true,
        canAccessAppointments: true,
        canAuthorizeReports: true
      };
    case 'CENTER_MANAGER':
      return {
        canCreateInvoices: true,
        canCollectPayments: true,
        canProcessRefunds: true,
        canEditCatalog: false,
        canViewMISReports: true,
        canApproveDeletions: false,
        canManageStaff: false,
        canManageReferrals: true,
        canAccessAppointments: true,
        canAuthorizeReports: false
      };
    case 'RECEPTIONIST':
      return {
        canCreateInvoices: true,
        canCollectPayments: true,
        canProcessRefunds: false,
        canEditCatalog: false,
        canViewMISReports: false,
        canApproveDeletions: false,
        canManageStaff: false,
        canManageReferrals: false,
        canAccessAppointments: true,
        canAuthorizeReports: false
      };
    case 'DIAGNOSTIC_DOCTOR':
      return {
        canCreateInvoices: false,
        canCollectPayments: false,
        canProcessRefunds: false,
        canEditCatalog: false,
        canViewMISReports: false,
        canApproveDeletions: false,
        canManageStaff: false,
        canManageReferrals: false,
        canAccessAppointments: false,
        canAuthorizeReports: true
      };
    case 'LAB_TECHNICIAN':
    case 'PATIENT':
    case 'REFERRING_DOCTOR':
    default:
      return {
        canCreateInvoices: false,
        canCollectPayments: false,
        canProcessRefunds: false,
        canEditCatalog: false,
        canViewMISReports: false,
        canApproveDeletions: false,
        canManageStaff: false,
        canManageReferrals: false,
        canAccessAppointments: false,
        canAuthorizeReports: false
      };
  }
};

const stripPasswordsFromStaffList = (list: StaffEmployee[]): StaffEmployee[] =>
  list.map(emp => ({ ...emp, password: '' }));

export const DiagnosticProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => {
    try {
      const saved = localStorage.getItem(AUTH_STORAGE_KEY);
      if (!saved) return null;
      const parsed: AuthUser = JSON.parse(saved);
      if (!parsed || !parsed.role) return null;
      if (parsed.sessionToken) {
        setAuthSessionToken(parsed.sessionToken);
        return parsed;
      }
      if (parsed.role === 'PATIENT' && parsed.username) {
        return parsed;
      }
      // Invalidate legacy passwordless / tokenless sessions cleanly
      localStorage.removeItem(AUTH_STORAGE_KEY);
      return null;
    } catch {
      return null;
    }
  });

  const isAuthenticated = !!currentUser;

  const [currentRole, setCurrentRole] = useState<UserRole>(() => {
    if (currentUser?.designation === 'Lab Technician' || currentUser?.role === 'LAB_TECHNICIAN' || currentUser?.username === 'KHUSHI-TECH3' || (currentUser?.name && currentUser.name.toLowerCase().includes('khushi'))) {
      return 'LAB_TECHNICIAN';
    }
    return currentUser?.role || 'RECEPTIONIST';
  });

  // Ensure active Lab Tech session updates to LAB_TECHNICIAN immediately
  useEffect(() => {
    if (currentUser && (currentUser.designation === 'Lab Technician' || currentUser.username === 'KHUSHI-TECH3' || (currentUser.name && currentUser.name.toLowerCase().includes('khushi')))) {
      if (currentUser.role !== 'LAB_TECHNICIAN' || currentRole !== 'LAB_TECHNICIAN') {
        const updatedUser: AuthUser = { ...currentUser, role: 'LAB_TECHNICIAN', designation: 'Lab Technician' };
        setCurrentUser(updatedUser);
        setCurrentRole('LAB_TECHNICIAN');
        try { localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(updatedUser)); } catch(e){}
      }
    }
  }, [currentUser, currentRole]);

  const [centers, setCenters] = useState<CenterBranch[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_PREFIX}CENTERS`);
      if (saved) {
        const parsed: CenterBranch[] = JSON.parse(saved);
        return parsed.map(c => {
          if (c.id === 'cnt-01' || c.address === 'Main Health Hub, Central Road' || c.phone === '+91 98765 43210' || c.name === 'Atlas Diagnostics' || c.name === 'Atlas Diagnostic Center') {
            return {
              ...c,
              name: c.id === 'cnt-01' ? 'Atlas Diagnostics Center' : c.name,
              address: 'Ganesh Market, 106, Ganeshpuri, Khajrana, Indore, Madhya Pradesh 452016',
              phone: '9111246208, 9111246308'
            };
          }
          return c;
        });
      }
      return INITIAL_CENTERS;
    } catch {
      return INITIAL_CENTERS;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_PREFIX}CENTERS`, JSON.stringify(centers));
    } catch (e) {
      console.warn(e);
    }
  }, [centers]);

  const addCenter = (centerData: Omit<CenterBranch, 'id' | 'sheetName'>): CenterBranch => {
    const rawCode = centerData.code?.trim() || `ATL-${Date.now().toString().slice(-4)}`;
    const cleanCode = rawCode.toUpperCase().replace(/[^A-Z0-9-]/g, '');
    const newCenter: CenterBranch = {
      ...centerData,
      id: `cnt-${Date.now().toString().slice(-4)}`,
      code: cleanCode,
      sheetName: `Orders_${cleanCode.replace(/[^a-zA-Z0-9]/g, '_')}`
    };
    setCenters(prev => [...prev, newCenter]);
    logActivity('TEST_MODIFIED', `Added new branch center: ${newCenter.name} (${newCenter.code})`, { centerId: newCenter.id });
    return newCenter;
  };

  const [selectedCenter, setSelectedCenter] = useState<CenterBranch>(() => centers[0] || INITIAL_CENTERS[0]);
  const [currentStaffId, setCurrentStaffId] = useState<string>(() => {
    return currentUser?.staffId || 'emp-01';
  });

  // Activity Log State
  const [activities, setActivities] = useState<ActivityLogItem[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_PREFIX}ACTIVITIES`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_PREFIX}ACTIVITIES`, JSON.stringify(activities));
    } catch (e) {
      console.warn(e);
    }
  }, [activities]);

  const logActivity = (
    actionType: ActivityLogItem['actionType'],
    details: string,
    metadata?: Record<string, any>,
    centerId?: string
  ): ActivityLogItem => {
    const newAct: ActivityLogItem = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      actionType,
      actorName: currentUser?.name || 'System Operator',
      actorRole: currentRole,
      centerId: centerId || selectedCenter.id,
      centerCode: selectedCenter.code,
      details,
      metadata
    };
    setActivities(prev => {
      const next = [newAct, ...prev.filter(a => a.id !== newAct.id)].slice(0, 1000);
      try {
        localStorage.setItem(`${STORAGE_PREFIX}ACTIVITIES`, JSON.stringify(next));
        // Defer activity log sync slightly so it does not compete for Apps Script write lock during primary mutations
        setTimeout(() => {
          syncActivityLogToGoogleSheets(newAct).catch((err: any) => console.warn('Activity sync failed:', err));
        }, 900);
      } catch (e) {
        console.warn(e);
      }
      return next;
    });
    return newAct;
  };

  // Staff Attendance Logs - Clean, zero mock data
  const [attendanceLogs, setAttendanceLogs] = useState<StaffAttendanceLog[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_PREFIX}ATTENDANCE`);
      if (saved) {
        const parsed: StaffAttendanceLog[] = JSON.parse(saved);
        return parsed.filter(a =>
          a.staffName !== 'Anjali Sharma' &&
          a.staffName !== 'Dr. Siddharth Mukherjee' &&
          a.id !== 'att-01' &&
          a.id !== 'att-02'
        );
      }
      return [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_PREFIX}ATTENDANCE`, JSON.stringify(attendanceLogs));
    } catch (e) {
      console.warn(e);
    }
  }, [attendanceLogs]);

  const [tests, setTests] = useState<DiagnosticTestItem[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_PREFIX}TESTS`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((t: DiagnosticTestItem) => {
            const rawSub = String(t.subDepartment || '').trim();
            const isDateString = rawSub.includes('GMT') || rawSub.includes(':') || rawSub.includes('2026') || rawSub.includes('Standard Time');
            return {
              ...t,
              subDepartment: (!rawSub || isDateString) ? resolveTestSubDepartment(t) : rawSub
            };
          });
        }
      }
      return INITIAL_TESTS;
    } catch {
      return INITIAL_TESTS;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_PREFIX}TESTS`, JSON.stringify(tests));
    } catch (e) {
      console.warn(e);
    }
  }, [tests]);

  // Two-way sync: Check Google Sheets for live rate adjustments on load
  useEffect(() => {
    let isMounted = true;
    const checkLiveRates = async () => {
      try {
        const res = await fetchTestsFromGoogleSheets();
        if (isMounted && res.success && res.tests && res.tests.length > 0) {
          const liveDelTests: Set<string> = (() => {
            try {
              const s = localStorage.getItem(`${STORAGE_PREFIX}DELETED_TEST_IDS`);
              const arr: string[] = s ? JSON.parse(s) : [];
              return new Set(arr.map(x => String(x).trim().toLowerCase()));
            } catch {
              return new Set();
            }
          })();
          const sanitized = res.tests
            .filter(t => !liveDelTests.has(String(t.id || '').trim().toLowerCase()) && !liveDelTests.has(String(t.code || '').trim().toLowerCase()) && !liveDelTests.has(String(t.name || '').trim().toLowerCase()))
            .map(t => {
              const rawSub = String(t.subDepartment || '').trim();
              const isDateString = rawSub.includes('GMT') || rawSub.includes(':') || rawSub.includes('2026') || rawSub.includes('Standard Time');
              return {
                ...t,
                subDepartment: (!rawSub || isDateString) ? resolveTestSubDepartment(t) : rawSub
              };
            });
          
          setTests(prev => {
            // Retain any newly added/local tests that are not yet returned in Google Sheets
            const fetchedIds = new Set(sanitized.map(t => String(t.id || '').trim().toLowerCase()));
            const fetchedCodes = new Set(sanitized.map(t => String(t.code || '').trim().toLowerCase()));
            const fetchedNames = new Set(sanitized.map(t => String(t.name || '').trim().toLowerCase()));
            
            const localOnlyTests = prev.filter(t => {
              const id = String(t.id || '').trim().toLowerCase();
              const code = String(t.code || '').trim().toLowerCase();
              const name = String(t.name || '').trim().toLowerCase();
              const isDeleted = liveDelTests.has(id) || liveDelTests.has(code) || liveDelTests.has(name);
              return !isDeleted && !fetchedIds.has(id) && (!code || !fetchedCodes.has(code)) && (!name || !fetchedNames.has(name));
            });

            return [...localOnlyTests, ...sanitized];
          });
        }
      } catch {
        // Offline mode: gracefully falls back to local storage
      }
    };
    checkLiveRates();
    return () => { isMounted = false; };
  }, []);

  const [deletedOrderIds, setDeletedOrderIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_PREFIX}DELETED_ORDER_IDS`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [deletedPatientIds, setDeletedPatientIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_PREFIX}DELETED_PATIENT_IDS`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [deletedExpenseIds, setDeletedExpenseIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_PREFIX}DELETED_EXPENSE_IDS`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [deletedAppointmentIds, setDeletedAppointmentIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_PREFIX}DELETED_APPOINTMENT_IDS`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [deletedDoctorRosterIds, setDeletedDoctorRosterIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_PREFIX}DELETED_DOCTOR_ROSTER_IDS`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [deletedStaffIds, setDeletedStaffIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_PREFIX}DELETED_STAFF_IDS`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [deletedReferrerIds, setDeletedReferrerIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_PREFIX}DELETED_REFERRER_IDS`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [deletedTestIds, setDeletedTestIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_PREFIX}DELETED_TEST_IDS`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [deletedAttendanceIds, setDeletedAttendanceIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_PREFIX}DELETED_ATTENDANCE_IDS`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Real-time live tombstone getters that read directly from storage to prevent stale closure issues in interval loops
  const getLiveDeletedOrderIds = React.useCallback((): Set<string> => {
    try {
      const s = localStorage.getItem(`${STORAGE_PREFIX}DELETED_ORDER_IDS`);
      const arr: string[] = s ? JSON.parse(s) : [];
      const set = new Set<string>();
      arr.forEach(x => {
        const raw = String(x).trim().toLowerCase();
        if (raw) {
          set.add(raw);
          const clean = raw.replace(/^(atl-ord-|atl-bar-)/i, '').trim();
          if (clean) {
            set.add(clean);
            set.add(`atl-ord-${clean}`);
            set.add(`atl-bar-${clean}`);
          }
        }
      });
      return set;
    } catch {
      return new Set();
    }
  }, []);

  const isOrderBlacklisted = React.useCallback((oId?: string, oInv?: string, oBar?: string, tombstoneSet?: Set<string>): boolean => {
    const liveDel = tombstoneSet || getLiveDeletedOrderIds();
    const candidates = [oId, oInv, oBar].filter(Boolean) as string[];
    for (const c of candidates) {
      const raw = String(c).trim().toLowerCase();
      if (!raw) continue;
      const clean = raw.replace(/^(atl-ord-|atl-bar-)/i, '').trim();
      if (
        liveDel.has(raw) ||
        (clean && (liveDel.has(clean) || liveDel.has(`atl-ord-${clean}`) || liveDel.has(`atl-bar-${clean}`)))
      ) {
        return true;
      }
    }
    return false;
  }, [getLiveDeletedOrderIds]);

  const getLiveDeletedPatientIds = React.useCallback((): Set<string> => {
    try {
      const s = localStorage.getItem(`${STORAGE_PREFIX}DELETED_PATIENT_IDS`);
      const arr: string[] = s ? JSON.parse(s) : [];
      return new Set(arr.map(x => String(x).trim().toLowerCase()));
    } catch {
      return new Set();
    }
  }, []);

  const getLiveDeletedExpenseIds = React.useCallback((): Set<string> => {
    try {
      const s = localStorage.getItem(`${STORAGE_PREFIX}DELETED_EXPENSE_IDS`);
      const arr: string[] = s ? JSON.parse(s) : [];
      return new Set(arr.map(x => String(x).trim().toLowerCase()));
    } catch {
      return new Set();
    }
  }, []);

  const getLiveDeletedAppointmentIds = React.useCallback((): Set<string> => {
    try {
      const s = localStorage.getItem(`${STORAGE_PREFIX}DELETED_APPOINTMENT_IDS`);
      const arr: string[] = s ? JSON.parse(s) : [];
      return new Set(arr.map(x => String(x).trim().toLowerCase()));
    } catch {
      return new Set();
    }
  }, []);

  const getLiveDeletedStaffIds = React.useCallback((): Set<string> => {
    try {
      const s = localStorage.getItem(`${STORAGE_PREFIX}DELETED_STAFF_IDS`);
      const arr: string[] = s ? JSON.parse(s) : [];
      return new Set(arr.map(x => String(x).trim().toLowerCase()));
    } catch {
      return new Set();
    }
  }, []);

  const getLiveDeletedDoctorRosterIds = React.useCallback((): Set<string> => {
    try {
      const s = localStorage.getItem(`${STORAGE_PREFIX}DELETED_DOCTOR_ROSTER_IDS`);
      const arr: string[] = s ? JSON.parse(s) : [];
      return new Set(arr.map(x => String(x).trim().toLowerCase()));
    } catch {
      return new Set();
    }
  }, []);

  const getLiveDeletedReferrerIds = React.useCallback((): Set<string> => {
    try {
      const s = localStorage.getItem(`${STORAGE_PREFIX}DELETED_REFERRER_IDS`);
      const arr: string[] = s ? JSON.parse(s) : [];
      return new Set(arr.map(x => String(x).trim().toLowerCase()));
    } catch {
      return new Set();
    }
  }, []);

  const getLiveDeletedTestIds = React.useCallback((): Set<string> => {
    try {
      const s = localStorage.getItem(`${STORAGE_PREFIX}DELETED_TEST_IDS`);
      const arr: string[] = s ? JSON.parse(s) : [];
      return new Set(arr.map(x => String(x).trim().toLowerCase()));
    } catch {
      return new Set();
    }
  }, []);

  const getLiveDeletedAttendanceIds = React.useCallback((): Set<string> => {
    try {
      const s = localStorage.getItem(`${STORAGE_PREFIX}DELETED_ATTENDANCE_IDS`);
      const arr: string[] = s ? JSON.parse(s) : [];
      return new Set(arr.map(x => String(x).trim().toLowerCase()));
    } catch {
      return new Set();
    }
  }, []);

  const [referrers, setReferrers] = useState<ReferringDoctor[]>(() => {
    try {
      const savedDel = localStorage.getItem(`${STORAGE_PREFIX}DELETED_REFERRER_IDS`);
      const delList: string[] = savedDel ? JSON.parse(savedDel) : [];
      const saved = localStorage.getItem(`${STORAGE_PREFIX}REFERRERS`);
      const list = saved ? JSON.parse(saved) : [];
      const filtered = list.filter((r: ReferringDoctor) => r.name !== 'Dr. Siddharth Mukherjee' && !delList.includes(r.id));
      return deduplicateAndCleanReferrers(filtered);
    } catch {
      return [];
    }
  });

  const [doctorRoster, setDoctorRoster] = useState<DoctorRosterItem[]>(() => {
    try {
      const savedDel = localStorage.getItem(`${STORAGE_PREFIX}DELETED_DOCTOR_ROSTER_IDS`);
      const delList: string[] = savedDel ? JSON.parse(savedDel) : [];
      const saved = localStorage.getItem(`${STORAGE_PREFIX}DOCTOR_ROSTER`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Purge mock seed doctors, deleted IDs, and old doctors
          const valid = parsed.filter((d: DoctorRosterItem) => {
            const idLower = String(d.id || '').trim().toLowerCase();
            const nameLower = String(d.name || '').trim().toLowerCase();
            if (idLower.startsWith('doc-ros-0')) return false;
            if (delList.includes(d.id) || delList.includes(idLower)) return false;
            if (nameLower.includes('rahul sharma') || nameLower.includes('sameer khan') || nameLower.includes('bhavna singhal') || nameLower.includes('siddharth mukherjee')) return false;
            return true;
          });
          if (valid.length > 0) return valid;
        }
      }
      return [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_PREFIX}DOCTOR_ROSTER`, JSON.stringify(doctorRoster));
    } catch (e) {
      console.warn(e);
    }
  }, [doctorRoster]);

  const [patients, setPatients] = useState<Patient[]>(() => {
    try {
      const savedDel = localStorage.getItem(`${STORAGE_PREFIX}DELETED_PATIENT_IDS`);
      const delList: string[] = savedDel ? JSON.parse(savedDel) : [];
      const saved = localStorage.getItem(`${STORAGE_PREFIX}PATIENTS`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.filter((p: Patient) => !delList.includes(p.id));
        }
      }
      return [];
    } catch {
      return [];
    }
  });

  const [allOrders, setAllOrders] = useState<DiagnosticOrder[]>(() => {
    try {
      const savedDeleted = localStorage.getItem(`${STORAGE_PREFIX}DELETED_ORDER_IDS`);
      const delList: string[] = savedDeleted ? JSON.parse(savedDeleted) : [];
      // Auto-blacklist legacy corrupted ghost orders and deleted orders
      const legacyGhostInvoices = [
        'INV-FB-CK2610-2900-261011',
        'INV-FB-MOHSIN-0-261011',
        'INV-FB-AH2610-4100-261011',
        'INV-2026-2277',
        'INV-2026-1051',
        'ATL-ORD-INV-2026-2277',
        'ATL-ORD-INV-2026-1051'
      ];
      legacyGhostInvoices.forEach(inv => {
        if (!delList.includes(inv)) delList.push(inv);
      });
      try { localStorage.setItem(`${STORAGE_PREFIX}DELETED_ORDER_IDS`, JSON.stringify(delList)); } catch(e){}

      const saved = localStorage.getItem(`${STORAGE_PREFIX}ORDERS`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const delSet = new Set<string>();
          delList.forEach(x => {
            const raw = String(x).trim().toLowerCase();
            if (raw) {
              delSet.add(raw);
              const clean = raw.replace(/^(atl-ord-|atl-bar-)/i, '').trim();
              if (clean) {
                delSet.add(clean);
                delSet.add(`atl-ord-${clean}`);
                delSet.add(`atl-bar-${clean}`);
              }
            }
          });

          const filtered = parsed.filter((o: DiagnosticOrder) => {
            const inv = String(o.invoiceNumber || '').trim().toLowerCase();
            const id = String(o.id || '').trim().toLowerCase();
            const bar = String(o.barcode || '').trim().toLowerCase();
            if (inv.startsWith('inv-fb-') || id.includes('inv-fb-') || inv === 'invoice no') return false;
            const cleanInv = inv.replace(/^(atl-ord-|atl-bar-)/i, '').trim();
            const cleanId = id.replace(/^(atl-ord-|atl-bar-)/i, '').trim();
            const cleanBar = bar.replace(/^(atl-ord-|atl-bar-)/i, '').trim();
            if (delSet.has(id) || delSet.has(inv) || delSet.has(bar)) return false;
            if (cleanInv && (delSet.has(cleanInv) || delSet.has(`atl-ord-${cleanInv}`) || delSet.has(`atl-bar-${cleanInv}`))) return false;
            if (cleanId && (delSet.has(cleanId) || delSet.has(`atl-ord-${cleanId}`) || delSet.has(`atl-bar-${cleanId}`))) return false;
            if (cleanBar && (delSet.has(cleanBar) || delSet.has(`atl-ord-${cleanBar}`) || delSet.has(`atl-bar-${cleanBar}`))) return false;
            return true;
          });
          const sanitized = sanitizeOrdersCollection(filtered);
          try {
            localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(sanitized));
          } catch (e) {}
          return sanitized;
        }
      }
      return [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(allOrders));
    } catch (e) {
      console.warn(e);
    }
  }, [allOrders]);

  const [isOnline, setIsOnline] = useState<boolean>(() => {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  });

  const [reports, setReports] = useState<DiagnosticReport[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_PREFIX}REPORTS`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const CLEAN_STAFF: StaffEmployee[] = [
    {
      id: 'emp-superadmin',
      name: 'Mohsina Akhtar',
      role: 'Super Admin',
      assignedCenterId: 'ALL',
      phone: '9876543210',
      email: 'admin@atlas.com',
      username: 'admin',
      password: '',
      status: 'Active',
      shift: 'All Hours (24/7)',
      monthlySalary: 0,
      hourlyRate: 0,
      workedHoursThisMonth: 0,
      totalShiftsCompleted: 0,
      attendancePct: 100,
      joinedDate: '2025-01-01',
      permissions: {
        canCreateInvoices: true, canCollectPayments: true, canProcessRefunds: true,
        canEditCatalog: true, canViewMISReports: true, canApproveDeletions: true,
        canManageStaff: true, canManageReferrals: true, canAccessAppointments: true,
        canAuthorizeReports: true
      }
    },
    {
      id: 'emp-tashmiya',
      name: 'Tashmiya',
      role: 'Receptionist',
      assignedCenterId: 'cnt-01',
      phone: '9455910933',
      email: 'tashmiya@atlas.com',
      username: 'TASHI',
      password: '',
      status: 'Active',
      shift: 'Morning (8:00 AM - 4:00 PM)',
      monthlySalary: 16000,
      hourlyRate: 100,
      workedHoursThisMonth: 0,
      totalShiftsCompleted: 0,
      attendancePct: 100,
      joinedDate: '2025-01-01',
      permissions: {
        canCreateInvoices: true, canCollectPayments: true, canAccessAppointments: true,
        canAuthorizeReports: false, canApproveDeletions: false
      }
    },
    {
      id: 'emp-rahul',
      name: 'Rahul Patel',
      role: 'Center Manager',
      assignedCenterId: 'cnt-01',
      phone: '7000413530',
      email: 'rahul@atlas.com',
      username: 'RAHUL_MGR',
      password: '',
      status: 'Active',
      shift: 'Custom (10:00 AM - 10:00 PM)',
      monthlySalary: 12000,
      hourlyRate: 75,
      workedHoursThisMonth: 0,
      totalShiftsCompleted: 0,
      attendancePct: 100,
      joinedDate: '2025-01-01',
      permissions: {
        canCreateInvoices: true, canCollectPayments: true, canProcessRefunds: true,
        canEditCatalog: false, canViewMISReports: true, canApproveDeletions: false,
        canManageStaff: false, canManageReferrals: true, canAccessAppointments: true,
        canAuthorizeReports: false
      }
    },
    {
      id: 'emp-khushi',
      name: 'Khushi Singh',
      role: 'Lab Technician',
      assignedCenterId: 'cnt-01',
      phone: '9111229044',
      email: 'khushi@atlas.com',
      username: 'KHUSHI-TECH3',
      password: '',
      status: 'Active',
      shift: 'Custom (10:00 AM - 08:30 PM)',
      monthlySalary: 20000,
      hourlyRate: 125,
      workedHoursThisMonth: 0,
      totalShiftsCompleted: 0,
      attendancePct: 100,
      joinedDate: '2025-01-01',
      permissions: { canAuthorizeReports: false }
    }
  ];

  // Load persistent pending order edits from localStorage so reloads/tab switches never lose uncommitted changes
  const loadPersistentOrderEdits = (): Map<string, { order: DiagnosticOrder; timestamp: number }> => {
    const map = new Map<string, { order: DiagnosticOrder; timestamp: number }>();
    try {
      const saved = localStorage.getItem(`${STORAGE_PREFIX}PENDING_ORDER_EDITS`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          parsed.forEach(([k, v]: [string, { order: DiagnosticOrder; timestamp: number }]) => {
            if (k && v && v.order) map.set(k, v);
          });
        }
      }
    } catch {}
    return map;
  };

  const savePersistentOrderEdits = (map: Map<string, { order: DiagnosticOrder; timestamp: number }>) => {
    try {
      const arr = Array.from(map.entries());
      localStorage.setItem(`${STORAGE_PREFIX}PENDING_ORDER_EDITS`, JSON.stringify(arr));
    } catch {}
  };

  const syncDirtyOrderEditsFromStorage = () => {
    const stored = loadPersistentOrderEdits();
    stored.forEach((v, k) => {
      const existing = dirtyOrderUpdatesRef.current.get(k);
      if (!existing || v.timestamp > existing.timestamp) {
        dirtyOrderUpdatesRef.current.set(k, v);
      }
    });
  };

  // In-memory & localStorage-backed cache tracking recently modified staff, order, and report records to lock them from stale background overwrites
  const dirtyStaffUpdatesRef = React.useRef<Map<string, { staff: StaffEmployee; timestamp: number }>>(new Map());
  const dirtyOrderUpdatesRef = React.useRef<Map<string, { order: DiagnosticOrder; timestamp: number }>>(loadPersistentOrderEdits());
  const staffRef = React.useRef<StaffEmployee[]>([]);
  const reportsRef = React.useRef<DiagnosticReport[]>(reports);

  // Persistent dirty-edit guard for Referring Doctors / Beneficiaries (prevents 10s cloud pull from reverting edits)
  const loadPersistentReferrerEdits = (): Map<string, { doctor: ReferringDoctor; timestamp: number }> => {
    const map = new Map<string, { doctor: ReferringDoctor; timestamp: number }>();
    try {
      const saved = localStorage.getItem(`${STORAGE_PREFIX}PENDING_REFERRER_EDITS`);
      if (saved) {
        const arr = JSON.parse(saved);
        if (Array.isArray(arr)) {
          arr.forEach(([k, v]: [string, any]) => {
            if (k && v && v.doctor) map.set(k, v);
          });
        }
      }
    } catch {}
    return map;
  };

  const savePersistentReferrerEdits = (map: Map<string, { doctor: ReferringDoctor; timestamp: number }>) => {
    try {
      localStorage.setItem(`${STORAGE_PREFIX}PENDING_REFERRER_EDITS`, JSON.stringify(Array.from(map.entries())));
    } catch {}
  };

  const dirtyReferrerUpdatesRef = React.useRef<Map<string, { doctor: ReferringDoctor; timestamp: number }>>(loadPersistentReferrerEdits());

  const markReferrerDirty = React.useCallback((doctor: ReferringDoctor) => {
    const now = Date.now();
    const idKey = String(doctor.id || '').trim().toLowerCase();
    const nameKey = String(doctor.name || '').toLowerCase().replace(/^(dr\.?|doctor|mr\.?|mrs\.?|ms\.?)\s*/i, '').replace(/[^a-z0-9]/g, '').trim();
    if (idKey) dirtyReferrerUpdatesRef.current.set(`id:${idKey}`, { doctor, timestamp: now });
    if (nameKey && nameKey.length >= 2) dirtyReferrerUpdatesRef.current.set(`name:${nameKey}`, { doctor, timestamp: now });
    savePersistentReferrerEdits(dirtyReferrerUpdatesRef.current);
  }, []);

  const clearReferrerDirty = React.useCallback((doctor: ReferringDoctor) => {
    const idKey = String(doctor.id || '').trim().toLowerCase();
    const nameKey = String(doctor.name || '').toLowerCase().replace(/^(dr\.?|doctor|mr\.?|mrs\.?|ms\.?)\s*/i, '').replace(/[^a-z0-9]/g, '').trim();
    if (idKey) dirtyReferrerUpdatesRef.current.delete(`id:${idKey}`);
    if (nameKey) dirtyReferrerUpdatesRef.current.delete(`name:${nameKey}`);
    savePersistentReferrerEdits(dirtyReferrerUpdatesRef.current);
  }, []);

  const getReportIdentityKey = (r: Pick<DiagnosticReport, 'id' | 'orderId' | 'testId'>) =>
    `${String(r.orderId || '').trim().toLowerCase()}::${String(r.testId || r.id || '').trim().toLowerCase()}`;

  const loadPersistentReportEdits = (): Map<string, { report: DiagnosticReport; timestamp: number }> => {
    const map = new Map<string, { report: DiagnosticReport; timestamp: number }>();
    try {
      const saved = localStorage.getItem(`${STORAGE_PREFIX}PENDING_REPORT_EDITS`);
      if (saved) {
        const arr = JSON.parse(saved);
        if (Array.isArray(arr)) {
          arr.forEach(([k, v]: [string, any]) => {
            if (v && v.report) map.set(k, v);
          });
        }
      }
    } catch {}
    return map;
  };

  const savePersistentReportEdits = (map: Map<string, { report: DiagnosticReport; timestamp: number }>) => {
    try {
      localStorage.setItem(`${STORAGE_PREFIX}PENDING_REPORT_EDITS`, JSON.stringify(Array.from(map.entries())));
    } catch {}
  };

  const dirtyReportUpdatesRef = React.useRef<Map<string, { report: DiagnosticReport; timestamp: number }>>(loadPersistentReportEdits());
  const reportSyncTimersRef = React.useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const enrichReportSignatureFromStaff = React.useCallback((rep: DiagnosticReport, staffList: StaffEmployee[]): DiagnosticReport => {
    if (rep.doctorSignatureUrl && rep.doctorSealUrl) return rep;
    const norm = (v?: string) => String(v || '').toLowerCase().replace(/^(dr\.?|doctor)\s*/i, '').replace(/[^a-z0-9]/g, '');
    const repDocKey = norm(rep.doctorName);
    const matchedDoc = staffList.find(s => {
      if (!s.signatureUrl && !s.sealUrl) return false;
      const sKey = norm(s.name);
      return Boolean(repDocKey && sKey && (sKey === repDocKey || sKey.includes(repDocKey) || repDocKey.includes(sKey)));
    });
    if (!matchedDoc) return rep;
    return {
      ...rep,
      doctorSignatureUrl: rep.doctorSignatureUrl || matchedDoc.signatureUrl,
      doctorSealUrl: rep.doctorSealUrl || matchedDoc.sealUrl
    };
  }, []);

  const scheduleReportCloudSync = React.useCallback((report: DiagnosticReport) => {
    const key = getReportIdentityKey(report);
    dirtyReportUpdatesRef.current.set(key, { report, timestamp: Date.now() });
    savePersistentReportEdits(dirtyReportUpdatesRef.current);

    const existingTimer = reportSyncTimersRef.current.get(key);
    if (existingTimer) clearTimeout(existingTimer);

    const timer = setTimeout(() => {
      reportSyncTimersRef.current.delete(key);
      syncReportToGoogleSheets(report)
        .then(res => {
          if (res.success && res.verified) {
            dirtyReportUpdatesRef.current.delete(key);
            savePersistentReportEdits(dirtyReportUpdatesRef.current);
          }
        })
        .catch(() => {});
    }, 120);
    reportSyncTimersRef.current.set(key, timer);
  }, []);

  const markOrderDirty = React.useCallback((order: DiagnosticOrder) => {
    const now = Date.now();
    const idKey = String(order.id || '').trim().toLowerCase();
    const invKey = String(order.invoiceNumber || '').trim().toLowerCase();
    if (idKey) dirtyOrderUpdatesRef.current.set(idKey, { order, timestamp: now });
    if (invKey) dirtyOrderUpdatesRef.current.set(invKey, { order, timestamp: now });
    savePersistentOrderEdits(dirtyOrderUpdatesRef.current);
  }, []);


  const deduplicateAndCleanStaff = React.useCallback((list: StaffEmployee[]): StaffEmployee[] => {
    const result: StaffEmployee[] = [];
    const idMap = new Map<string, number>(); // lower(id) -> index in result
    const userMap = new Map<string, number>(); // lower(username) -> index in result
    const phoneMap = new Map<string, number>(); // 10-digit phone -> index in result
    const now = Date.now();

    for (const raw of list) {
      if (!raw || (!raw.name && !raw.username && !raw.id)) continue;

      // Filter legacy demo test accounts
      const nameLower = (raw.name || '').trim().toLowerCase();
      if (
        nameLower === 'anjali sharma' ||
        nameLower === 'dr. siddharth mukherjee' ||
        nameLower.includes('sarah jenkins')
      ) {
        continue;
      }

      const idKey = (raw.id || '').trim().toLowerCase();
      const userKey = (raw.username || '').trim().toLowerCase();
      const phoneDigits = (raw.phone || '').replace(/[^0-9]/g, '');
      const phoneKey = phoneDigits.length >= 10 ? phoneDigits.slice(-10) : '';

      // Check if we already have this employee by ID, Username, or Phone
      let existingIdx = -1;
      if (idKey && idMap.has(idKey)) {
        existingIdx = idMap.get(idKey)!;
      } else if (userKey && userMap.has(userKey)) {
        existingIdx = userMap.get(userKey)!;
      } else if (phoneKey && phoneMap.has(phoneKey)) {
        existingIdx = phoneMap.get(phoneKey)!;
      }

      if (existingIdx >= 0) {
        // Merge into existing record in-place - DO NOT CREATE A DUPLICATE!
        const existing = result[existingIdx];

        // Conflict Protection: If existing was modified locally within the last 5 minutes (300,000ms),
        // or if existing.updatedAt is more recent than raw.updatedAt, preserve local user edits!
        const dirtyEntry = (idKey && dirtyStaffUpdatesRef.current.get(idKey)) ||
                           (userKey && dirtyStaffUpdatesRef.current.get(userKey)) ||
                           (phoneKey && dirtyStaffUpdatesRef.current.get(phoneKey)) ||
                           (existing.id && dirtyStaffUpdatesRef.current.get(existing.id.toLowerCase())) ||
                           (existing.username && dirtyStaffUpdatesRef.current.get(existing.username.toLowerCase()));

        const isRecentlyEdited = !!dirtyEntry && (now - dirtyEntry.timestamp < 300000);

        const existingTime = existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0;
        const rawTime = raw.updatedAt ? new Date(raw.updatedAt).getTime() : 0;
        const existingIsNewer = existingTime > 0 && existingTime >= rawTime;

        const protectExisting = isRecentlyEdited || existingIsNewer;

        // Priority for custom password: never overwrite a non-empty password with undefined, empty or default
        let mergedPassword = existing.password || 'Atlas@123';
        if (raw.password && raw.password.trim() !== '') {
          if (!protectExisting && (raw.password !== 'Atlas@123' || !existing.password || existing.password === 'Atlas@123')) {
            mergedPassword = raw.password.trim();
          }
        }

        // Username merge
        let mergedUsername = existing.username || '';
        if (!protectExisting && raw.username && raw.username.trim() !== '') {
          mergedUsername = raw.username.trim();
        } else if (!mergedUsername && raw.username) {
          mergedUsername = raw.username.trim();
        } else if (!mergedUsername) {
          mergedUsername = (raw.name || existing.name || '').toLowerCase().replace(/\s+/g, '');
        }

        // Monthly salary merge: preserve local configured salary
        let mergedSalary = existing.monthlySalary ?? 0;
        if (protectExisting) {
          mergedSalary = existing.monthlySalary ?? raw.monthlySalary ?? 0;
        } else if (raw.monthlySalary !== undefined && raw.monthlySalary > 0) {
          mergedSalary = raw.monthlySalary;
        } else if (existing.monthlySalary !== undefined && existing.monthlySalary > 0) {
          mergedSalary = existing.monthlySalary;
        }

        // Hourly rate merge
        let mergedHourly = existing.hourlyRate ?? 0;
        if (protectExisting) {
          mergedHourly = existing.hourlyRate ?? raw.hourlyRate ?? Math.round(mergedSalary / 160);
        } else if (raw.hourlyRate !== undefined && raw.hourlyRate > 0) {
          mergedHourly = raw.hourlyRate;
        } else {
          mergedHourly = Math.round(mergedSalary / 160);
        }

        // Phone merge
        let mergedPhone = existing.phone || '';
        if (!protectExisting && raw.phone && raw.phone.trim() !== '') {
          mergedPhone = raw.phone.trim();
        } else if (!mergedPhone && raw.phone) {
          mergedPhone = raw.phone.trim();
        }

        const merged: StaffEmployee = {
          ...existing,
          ...raw,
          // Always preserve non-empty ID
          id: existing.id || raw.id,
          name: protectExisting ? existing.name : ((raw.name && raw.name.trim() !== '') ? raw.name.trim() : existing.name),
          role: protectExisting ? (existing.role || raw.role || 'Receptionist') : (raw.role || existing.role || 'Receptionist'),
          assignedCenterId: protectExisting ? (existing.assignedCenterId || raw.assignedCenterId || 'cnt-01') : (raw.assignedCenterId || existing.assignedCenterId || 'cnt-01'),
          username: mergedUsername,
          password: mergedPassword,
          phone: mergedPhone,
          email: protectExisting ? (existing.email || raw.email || '') : ((raw.email !== undefined && raw.email !== '') ? raw.email.trim() : existing.email),
          status: protectExisting ? (existing.status || raw.status || 'Active') : (raw.status || existing.status || 'Active'),
          shift: protectExisting ? (existing.shift || raw.shift || 'Morning (8:00 AM - 4:00 PM)') : (raw.shift || existing.shift || 'Morning (8:00 AM - 4:00 PM)'),
          shiftStartTime: protectExisting ? (existing.shiftStartTime || raw.shiftStartTime) : (raw.shiftStartTime || existing.shiftStartTime),
          shiftEndTime: protectExisting ? (existing.shiftEndTime || raw.shiftEndTime) : (raw.shiftEndTime || existing.shiftEndTime),
          shiftTiming: protectExisting ? (existing.shiftTiming || raw.shiftTiming) : (raw.shiftTiming || existing.shiftTiming),
          monthlySalary: mergedSalary,
          hourlyRate: mergedHourly,
          workedHoursThisMonth: Math.max(raw.workedHoursThisMonth || 0, existing.workedHoursThisMonth || 0),
          totalShiftsCompleted: Math.max(raw.totalShiftsCompleted || 0, existing.totalShiftsCompleted || 0),
          isLoggedIn: existing.isLoggedIn ?? raw.isLoggedIn ?? false,
          lastLoginAt: existing.lastLoginAt || raw.lastLoginAt,
          lastLogoutAt: existing.lastLogoutAt || raw.lastLogoutAt,
          permissions: protectExisting ? (existing.permissions || raw.permissions) : (raw.permissions || existing.permissions),
          signatureUrl: existing.signatureUrl || raw.signatureUrl,
          sealUrl: existing.sealUrl || raw.sealUrl,
          registrationNo: existing.registrationNo || raw.registrationNo,
          updatedAt: protectExisting ? (existing.updatedAt || new Date().toISOString()) : (raw.updatedAt || existing.updatedAt || new Date().toISOString())
        };

        result[existingIdx] = merged;
        if (merged.id) idMap.set(merged.id.toLowerCase(), existingIdx);
        if (merged.username) userMap.set(merged.username.toLowerCase(), existingIdx);
        if (phoneKey) phoneMap.set(phoneKey, existingIdx);
      } else {
        // New unique record
        const employee: StaffEmployee = {
          ...raw,
          id: raw.id || `emp-${Date.now()}`,
          name: (raw.name || '').trim(),
          role: raw.role || 'Receptionist',
          assignedCenterId: raw.assignedCenterId || 'cnt-01',
          username: (raw.username && raw.username.trim() !== '') ? raw.username.trim() : (raw.name || '').toLowerCase().replace(/\s+/g, ''),
          password: '',
          status: raw.status || 'Active',
          shift: raw.shift || 'Morning (8:00 AM - 4:00 PM)',
          monthlySalary: raw.monthlySalary || 0,
          hourlyRate: raw.hourlyRate || Math.round((raw.monthlySalary || 0) / 160),
          updatedAt: raw.updatedAt || new Date().toISOString()
        };
        const idx = result.length;
        result.push(employee);
        if (employee.id) idMap.set(employee.id.toLowerCase(), idx);
        if (employee.username) userMap.set(employee.username.toLowerCase(), idx);
        if (phoneKey) phoneMap.set(phoneKey, idx);
      }
    }

    return result;
  }, []);

  const [staff, setStaff] = useState<StaffEmployee[]>(() => {
    try {
      const savedDel = localStorage.getItem(`${STORAGE_PREFIX}DELETED_STAFF_IDS`);
      const delList: string[] = savedDel ? JSON.parse(savedDel) : [];
      const saved = localStorage.getItem(`${STORAGE_PREFIX}STAFF`);
      let list: StaffEmployee[] = saved ? JSON.parse(saved) : CLEAN_STAFF;
        
      if (!localStorage.getItem('STAFF_PURGED_V7')) {
        localStorage.setItem('STAFF_PURGED_V7', 'true');
        list = CLEAN_STAFF;
        try { localStorage.setItem(`${STORAGE_PREFIX}STAFF`, JSON.stringify(CLEAN_STAFF)); } catch(e){}
      }
      const deduplicated = deduplicateAndCleanStaff(list).filter(s => !delList.includes(s.id));
      return deduplicated.length > 0 ? deduplicated : CLEAN_STAFF;
    } catch {
      return CLEAN_STAFF;
    }
  });

  const [allExpenses, setAllExpenses] = useState<OperatingExpense[]>(() => {
    try {
      const savedDel = localStorage.getItem(`${STORAGE_PREFIX}DELETED_EXPENSE_IDS`);
      const delList: string[] = savedDel ? JSON.parse(savedDel) : [];
      const saved = localStorage.getItem(`${STORAGE_PREFIX}EXPENSES`);
      const list: OperatingExpense[] = saved ? JSON.parse(saved) : [];
      return list.filter(e => !delList.includes(e.id));
    } catch {
      return [];
    }
  });

  const [allAppointments, setAllAppointments] = useState<PatientAppointment[]>(() => {
    try {
      const savedDel = localStorage.getItem(`${STORAGE_PREFIX}DELETED_APPOINTMENT_IDS`);
      const delList: string[] = savedDel ? JSON.parse(savedDel) : [];
      const saved = localStorage.getItem(`${STORAGE_PREFIX}APPOINTMENTS`);
      const list: PatientAppointment[] = saved ? JSON.parse(saved) : [];
      return list.filter(a => !delList.includes(a.id));
    } catch {
      return [];
    }
  });

  // Persistent references for immediate, race-condition-free Google Sheets synchronization
  const ordersRef = React.useRef<DiagnosticOrder[]>(allOrders);
  ordersRef.current = allOrders;
  const expensesRef = React.useRef<OperatingExpense[]>(allExpenses);
  expensesRef.current = allExpenses;
  const patientsRef = React.useRef<Patient[]>(patients);
  patientsRef.current = patients;
  const referrersRef = React.useRef<ReferringDoctor[]>(referrers);
  referrersRef.current = referrers;
  const appointmentsRef = React.useRef<PatientAppointment[]>(allAppointments);
  appointmentsRef.current = allAppointments;
  const rosterRef = React.useRef<DoctorRosterItem[]>(doctorRoster);
  rosterRef.current = doctorRoster;
  const testsRef = React.useRef<DiagnosticTestItem[]>(tests);
  testsRef.current = tests;

  const deletedOrdersRef = React.useRef<string[]>(deletedOrderIds);
  deletedOrdersRef.current = deletedOrderIds;
  const deletedPatientsRef = React.useRef<string[]>(deletedPatientIds);
  deletedPatientsRef.current = deletedPatientIds;
  const deletedExpensesRef = React.useRef<string[]>(deletedExpenseIds);
  deletedExpensesRef.current = deletedExpenseIds;
  const deletedAppointmentsRef = React.useRef<string[]>(deletedAppointmentIds);
  deletedAppointmentsRef.current = deletedAppointmentIds;
  const deletedStaffRef = React.useRef<string[]>(deletedStaffIds);
  deletedStaffRef.current = deletedStaffIds;
  const deletedRosterRef = React.useRef<string[]>(deletedDoctorRosterIds);
  deletedRosterRef.current = deletedDoctorRosterIds;
  const deletedReferrersRef = React.useRef<string[]>(deletedReferrerIds);
  deletedReferrersRef.current = deletedReferrerIds;
  const deletedTestsRef = React.useRef<string[]>(deletedTestIds);
  deletedTestsRef.current = deletedTestIds;
  const deletedAttendanceRef = React.useRef<string[]>(deletedAttendanceIds);
  deletedAttendanceRef.current = deletedAttendanceIds;

  const [googleSheetsConfig, setGoogleSheetsConfig] = useState<GoogleSheetsConfig>(() => ({
    webAppUrl: getGoogleSheetsUrl(),
    autoSyncEnabled: true,
    syncStatus: 'SUCCESS'
  }));

  const unsyncedOrdersCount = useMemo(() => {
    const unsyncedOrd = allOrders.filter(o => !o.syncedToGoogleSheets && !o.isDeleted && !o.deletionPendingApproval).length;
    const unsyncedPat = patients.filter(p => !p.syncedToGoogleSheets && !p.isDeleted).length;
    const unsyncedExp = allExpenses.filter(e => !e.syncedToGoogleSheets && !e.isDeleted).length;
    const unsyncedApt = allAppointments.filter(a => !(a as any).syncedToGoogleSheets).length;
    return unsyncedOrd + unsyncedPat + unsyncedExp + unsyncedApt;
  }, [allOrders, patients, allExpenses, allAppointments]);

  // --- Cross-Device Persistent Deletion Retry Queue ---
  type PendingDeleteTask =
    | { key: string; kind: 'ORDER_DELETE'; orderId: string; invoiceNumber?: string; centerCode?: string; barcode?: string }
    | { key: string; kind: 'ORDER_REQUEST_DELETE'; orderId: string; invoiceNumber?: string; barcode?: string; reason?: string; requestedBy?: string }
    | { key: string; kind: 'ORDER_REJECT_DELETE'; orderId: string; invoiceNumber?: string; barcode?: string }
    | { key: string; kind: 'PATIENT_DELETE'; patientId: string; uhid?: string; phone?: string; name?: string }
    | { key: string; kind: 'EXPENSE_DELETE'; expenseId: string; receiptNo?: string }
    | { key: string; kind: 'APPOINTMENT_DELETE'; appointmentId: string; patientPhone?: string; patientName?: string }
    | { key: string; kind: 'DOCTOR_DELETE'; doctorId: string; name?: string; phone?: string }
    | { key: string; kind: 'STAFF_DELETE'; staffId: string; username?: string; phone?: string; email?: string }
    | { key: string; kind: 'ROSTER_DELETE'; doctorId: string; name?: string; phone?: string }
    | { key: string; kind: 'TEST_DELETE'; testId: string; name?: string; code?: string };

  const loadPendingDeletes = (): PendingDeleteTask[] => {
    try {
      const raw = localStorage.getItem(`${STORAGE_PREFIX}PENDING_DELETES`);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const savePendingDeletes = (tasks: PendingDeleteTask[]) => {
    try {
      localStorage.setItem(`${STORAGE_PREFIX}PENDING_DELETES`, JSON.stringify(tasks));
    } catch (e) {
      console.warn('Failed to persist pending deletes:', e);
    }
  };

  const enqueuePendingDelete = (task: PendingDeleteTask) => {
    const existing = loadPendingDeletes().filter(t => {
      if (t.key === task.key) return false;
      // Permanent delete supersedes any pending soft-delete or reject task for the same order
      if (task.kind === 'ORDER_DELETE' && t.key.endsWith(task.key.replace(/^ORDER_DELETE:/, ':'))) {
        return false;
      }
      return true;
    });
    existing.push(task);
    savePendingDeletes(existing);
  };

  const removePendingDelete = (key: string) => {
    const existing = loadPendingDeletes();
    const filtered = existing.filter(t => t.key !== key);
    if (filtered.length !== existing.length) {
      savePendingDeletes(filtered);
    }
  };

  const executePendingDeleteTask = async (task: PendingDeleteTask): Promise<boolean> => {
    try {
      let res;
      if (task.kind === 'ORDER_DELETE') {
        res = await deleteOrderFromGoogleSheets(task.orderId, task.invoiceNumber, task.centerCode, task.barcode);
      } else if (task.kind === 'ORDER_REQUEST_DELETE') {
        res = await requestDeleteOrderInGoogleSheets(task.orderId, task.invoiceNumber, task.barcode, task.reason, task.requestedBy);
      } else if (task.kind === 'ORDER_REJECT_DELETE') {
        res = await rejectDeleteOrderInGoogleSheets(task.orderId, task.invoiceNumber, task.barcode);
      } else if (task.kind === 'PATIENT_DELETE') {
        res = await deletePatientFromGoogleSheets(task.patientId, task.uhid, task.phone, task.name);
      } else if (task.kind === 'EXPENSE_DELETE') {
        res = await deleteExpenseFromGoogleSheets(task.expenseId, task.receiptNo);
      } else if (task.kind === 'APPOINTMENT_DELETE') {
        res = await deleteAppointmentFromGoogleSheets(task.appointmentId, task.patientPhone, task.patientName);
      } else if (task.kind === 'DOCTOR_DELETE') {
        res = await deleteReferringDoctorFromGoogleSheets(task.doctorId, task.name, task.phone);
      } else if (task.kind === 'STAFF_DELETE') {
        res = await deleteStaffFromGoogleSheets(task.staffId, task.username, task.phone, task.email);
      } else if (task.kind === 'ROSTER_DELETE') {
        res = await deleteDoctorRosterFromGoogleSheets(task.doctorId, task.name, task.phone);
      } else if (task.kind === 'TEST_DELETE') {
        res = await deleteTestFromGoogleSheets(task.testId, task.name, task.code);
      }
      if (res?.success && res?.verified === true) {
        removePendingDelete(task.key);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const flushPendingDeletes = async (): Promise<{ flushed: number; remaining: number }> => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { flushed: 0, remaining: loadPendingDeletes().length };
    }
    const queue = loadPendingDeletes();
    if (queue.length === 0) return { flushed: 0, remaining: 0 };
    let flushed = 0;
    for (const task of queue) {
      const ok = await executePendingDeleteTask(task);
      if (ok) flushed++;
    }
    return { flushed, remaining: loadPendingDeletes().length };
  };

  const isPullInFlightRef = React.useRef<Promise<{ success: boolean; count: number; message: string }> | null>(null);
  const isSyncQueueInFlightRef = React.useRef<Promise<{ syncedCount: number; failedCount: number }> | null>(null);

  const syncOfflineQueue = async (): Promise<{ syncedCount: number; failedCount: number }> => {
    if (!navigator.onLine || !getAuthSessionToken()) {
      return { syncedCount: 0, failedCount: 0 };
    }
    if (isSyncQueueInFlightRef.current) {
      return isSyncQueueInFlightRef.current;
    }
    const execQueueSync = async (): Promise<{ syncedCount: number; failedCount: number }> => {
      let syncedCount = 0;
      let failedCount = 0;

      // 0. Flush any pending deletions / soft-delete requests FIRST so pulled snapshots never resurrect deleted rows
      const delFlush = await flushPendingDeletes();
      syncedCount += delFlush.flushed;
      failedCount += delFlush.remaining;

      // 1. Sync pending orders directly to Google Sheets (reading live refs so interval closures never use stale mount arrays)
      syncDirtyOrderEditsFromStorage();
      const liveOrdersList = ordersRef.current;
      const syncedOrderKeys = new Set<string>();
      const pendingOrdersToSync: DiagnosticOrder[] = [];

      liveOrdersList.forEach(o => {
        if (!o.syncedToGoogleSheets && !(o.isDeleted && !o.deletionPendingApproval)) {
          const k = String(o.id || o.invoiceNumber || '').trim().toLowerCase();
          if (k) syncedOrderKeys.add(k);
          pendingOrdersToSync.push(o);
        }
      });
      dirtyOrderUpdatesRef.current.forEach(entry => {
        const o = entry.order;
        const k = String(o.id || o.invoiceNumber || '').trim().toLowerCase();
        if (o && !(o.isDeleted && !o.deletionPendingApproval) && k && !syncedOrderKeys.has(k)) {
          syncedOrderKeys.add(k);
          pendingOrdersToSync.push(o);
        }
      });

      for (const ord of pendingOrdersToSync) {
        try {
          // Never send isUpdate: true for brand-new orders not yet confirmed in Google Sheets;
          // otherwise GAS skips resolveInvoiceCollisionIfNeeded and can overwrite another staff member's order.
          const payloadOrder = ord.isDeleted ? ord : { ...ord, isUpdate: Boolean(ord.syncedToGoogleSheets && (ord as any).updatedAt) };
          const res = await syncOrderToGoogleSheets(payloadOrder as DiagnosticOrder, ord.centerCode || selectedCenter.code);
          if (res.success) {
            const assignedInv = res.data?.assignedInvoiceNumber;
            const assignedId = res.data?.assignedOrderId;
            const assignedBar = res.data?.assignedBarcode;
            const invChanged = assignedInv && assignedInv !== ord.invoiceNumber;
            const verifiedByCloud = res.verified === true;
            if (verifiedByCloud) syncedCount++;
            else failedCount++;

            if (verifiedByCloud || invChanged) {
              syncDirtyOrderEditsFromStorage();
            setAllOrders(prev => {
                const mapped = prev.map(o => {
                  if (o.id !== ord.id) return o;
                  const updatedOrd: DiagnosticOrder = invChanged
                    ? {
                        ...o,
                        invoiceNumber: assignedInv,
                        id: assignedId || `ATL-ORD-${assignedInv}`,
                        barcode: assignedBar || `ATL-BAR-${assignedInv}`,
                        syncedToGoogleSheets: verifiedByCloud
                      }
                    : { ...o, syncedToGoogleSheets: verifiedByCloud };
                  return updatedOrd;
                });
                try {
                  localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(mapped));
                } catch {}
                return mapped;
              });
            }

            if (invChanged && assignedId) {
              setReports(prev =>
                prev.map(r => {
                  if (r.orderId === ord.id) {
                    const updatedRep = { ...r, orderId: assignedId };
                    scheduleReportCloudSync(updatedRep);
                    return updatedRep;
                  }
                  return r;
                })
              );
            }
          } else {
            failedCount++;
          }
        } catch {
          failedCount++;
        }
      }

      // 2. Sync pending patients directly to Google Sheets
      const pendingPatients = patientsRef.current.filter(p => !p.syncedToGoogleSheets && !p.isDeleted);
      for (const pat of pendingPatients) {
        try {
          const res = await syncPatientToGoogleSheets(pat);
          if (res.success && res.verified === true) {
            syncedCount++;
            setPatients(prev => prev.map(p => p.id === pat.id ? { ...p, syncedToGoogleSheets: true } : p));
          } else {
            failedCount++;
          }
        } catch {
          failedCount++;
        }
      }

      // 3. Sync pending expenses directly to Google Sheets
      const pendingExpenses = expensesRef.current.filter(e => !e.syncedToGoogleSheets && !e.isDeleted);
      for (const exp of pendingExpenses) {
        try {
          const res = await syncExpenseToGoogleSheets(exp);
          if (res.success && res.verified === true) {
            syncedCount++;
            setAllExpenses(prev => prev.map(e => e.id === exp.id ? { ...e, syncedToGoogleSheets: true } : e));
          } else {
            failedCount++;
          }
        } catch {
          failedCount++;
        }
      }

      // 4. Sync pending appointments directly to Google Sheets
      const pendingAppointments = appointmentsRef.current.filter(a => !(a as any).syncedToGoogleSheets);
      for (const apt of pendingAppointments) {
        try {
          const res = await syncAppointmentToGoogleSheets(apt);
          if (res.success && res.verified === true) {
            syncedCount++;
            setAllAppointments(prev => prev.map(a => a.id === apt.id ? { ...a, syncedToGoogleSheets: true } : a));
          } else {
            failedCount++;
          }
        } catch {
          failedCount++;
        }
      }

      // 4b. Sync pending dirty referring doctors & beneficiaries directly to Google Sheets
      const processedRefIds = new Set<string>();
      for (const [, entry] of Array.from(dirtyReferrerUpdatesRef.current.entries())) {
        const doc = entry.doctor;
        const docKey = String(doc?.id || doc?.name || '').trim().toLowerCase();
        if (!doc || !docKey || processedRefIds.has(docKey)) continue;
        processedRefIds.add(docKey);
        try {
          const res = await syncReferringDoctorToGoogleSheets(doc);
          if (res.success && res.verified === true) {
            syncedCount++;
          } else {
            failedCount++;
          }
        } catch {
          failedCount++;
        }
      }

      // 5. Sync pending dirty diagnostic reports directly to Google Sheets
      for (const [rKey, entry] of Array.from(dirtyReportUpdatesRef.current.entries())) {
        try {
          const res = await syncReportToGoogleSheets(entry.report);
          if (res.success && res.verified === true) {
            syncedCount++;
            dirtyReportUpdatesRef.current.delete(rKey);
            savePersistentReportEdits(dirtyReportUpdatesRef.current);
          } else {
            failedCount++;
          }
        } catch {
          failedCount++;
        }
      }

      if (syncedCount > 0) {
        triggerDebouncedFullBackupToSheets(200);
        logActivity(
          'SYNC_PERFORMED',
          `Synchronized ${syncedCount} records directly with Google Sheets.`
        );
      }

      return { syncedCount, failedCount };
    };

    const runPromise = execQueueSync().finally(() => {
      isSyncQueueInFlightRef.current = null;
    });
    isSyncQueueInFlightRef.current = runPromise;
    return runPromise;
  };

  const [lastCloudSyncTime, setLastCloudSyncTime] = useState<string>(new Date().toISOString());
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'SYNCED' | 'SYNCING' | 'OFFLINE'>('SYNCED');

  const pushCurrentStateToCloud = async (_overrides?: any) => {
    // Hardwired directly to Google Sheets - zero third-party cloud hub dependency
  };

  const syncWithGlobalCloud = async (
    forceNotify: boolean = false
  ): Promise<{ success: boolean; count: number; message: string }> => {
    return pullOrdersFromGoogleSheets(forceNotify);
  };

  /**
   * Deep Purge and Deduplication Engine: Eliminates duplicate cloned records from Google Sheets
   * and local memory, restoring clean, uniform orders across all devices.
   */
  const purgeDuplicateOrders = async (): Promise<{ removedCount: number; totalRemaining: number }> => {
    let removedCount = 0;
    let totalRemaining = 0;

    // 1. First clean local state and cache
    setAllOrders(prev => {
      const cleaned = sanitizeOrdersCollection(prev, patients);
      removedCount = Math.max(0, prev.length - cleaned.length);
      totalRemaining = cleaned.length;
      try {
        localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(cleaned));
      } catch (e) {
        console.warn(e);
      }
      pushCurrentStateToCloud({ orders: cleaned });
      return cleaned;
    });

    // 2. Physically purge duplicate rows in Google Sheets
    if (navigator.onLine) {
      try {
        await purgeDuplicateOrdersInGoogleSheets();
        // 3. Immediately pull the cleaned, deduplicated sheets data so this device reflects exact sheet state
        await pullOrdersFromGoogleSheets(false);
      } catch (err) {
        console.warn('Error purging duplicate orders from Google Sheets:', err);
      }
    }

    logActivity('SYNC_PERFORMED', `Purged duplicate order records in Google Sheets and local state (${removedCount} duplicate items removed, ${totalRemaining} clean orders active).`);
    return { removedCount, totalRemaining };
  };

  /**
   * Pulls existing orders, patients, doctors, appointments, staff & roster explicitly from Google Sheets
   * and synchronizes to local state and Cloud Hub
   */
  const pullOrdersFromGoogleSheets = async (
    forceNotify: boolean = false
  ): Promise<{ success: boolean; count: number; message: string }> => {
    if (!navigator.onLine) {
      setCloudSyncStatus('OFFLINE');
      return { success: false, count: 0, message: 'Device is offline' };
    }
    if (!getAuthSessionToken()) {
      return { success: false, count: 0, message: 'Sign in required before loading clinical data' };
    }
    if (isPullInFlightRef.current && !forceNotify) {
      return isPullInFlightRef.current;
    }

    const execPull = async (): Promise<{ success: boolean; count: number; message: string }> => {
      try {
        // Always flush queued deletions before fetching cloud snapshot
        await flushPendingDeletes();

        const sheetRes = await fetchOrdersAndDataFromGoogleSheets();
        if (sheetRes.unauthorized) {
          setCloudSyncStatus('OFFLINE');
          return { success: false, count: 0, message: sheetRes.message || 'Session expired — please sign in again' };
        }
        let totalNewOrUpdated = 0;

        // Merge cloud-level Deleted_Tombstones with local tombstones so deletions never resurrect across devices
        const liveDelOrders = getLiveDeletedOrderIds();
        if (Array.isArray(sheetRes.deletedOrderIds) && sheetRes.deletedOrderIds.length > 0) {
          const addedCloudIds: string[] = [];
          sheetRes.deletedOrderIds.forEach(rawId => {
            const raw = String(rawId || '').trim().toLowerCase();
            if (raw && !liveDelOrders.has(raw)) {
              liveDelOrders.add(raw);
              addedCloudIds.push(raw);
              const clean = raw.replace(/^(atl-ord-|atl-bar-)/i, '').trim();
              if (clean) {
                liveDelOrders.add(clean);
                liveDelOrders.add(`atl-ord-${clean}`);
                liveDelOrders.add(`atl-bar-${clean}`);
              }
            }
          });
          if (addedCloudIds.length > 0) {
            try {
              const cur = JSON.parse(localStorage.getItem(`${STORAGE_PREFIX}DELETED_ORDER_IDS`) || '[]');
              const merged = Array.from(new Set([...(Array.isArray(cur) ? cur : []), ...sheetRes.deletedOrderIds]));
              localStorage.setItem(`${STORAGE_PREFIX}DELETED_ORDER_IDS`, JSON.stringify(merged));
            } catch {}
          }
        }

        const liveDelPatients = getLiveDeletedPatientIds();
        if (Array.isArray(sheetRes.deletedPatientIds)) {
          sheetRes.deletedPatientIds.forEach(id => {
            const clean = String(id || '').trim().toLowerCase();
            if (clean) liveDelPatients.add(clean);
          });
        }
        const liveDelExpenses = getLiveDeletedExpenseIds();
        if (Array.isArray(sheetRes.deletedExpenseIds)) {
          sheetRes.deletedExpenseIds.forEach(id => {
            const clean = String(id || '').trim().toLowerCase();
            if (clean) liveDelExpenses.add(clean);
          });
        }
        const liveDelAppointments = getLiveDeletedAppointmentIds();
        if (Array.isArray(sheetRes.deletedAppointmentIds)) {
          sheetRes.deletedAppointmentIds.forEach(id => {
            const clean = String(id || '').trim().toLowerCase();
            if (clean) liveDelAppointments.add(clean);
          });
        }
        const liveDelStaff = getLiveDeletedStaffIds();
        if (Array.isArray(sheetRes.deletedStaffIds)) {
          sheetRes.deletedStaffIds.forEach(id => {
            const clean = String(id || '').trim().toLowerCase();
            if (clean) liveDelStaff.add(clean);
          });
        }
        const liveDelRoster = getLiveDeletedDoctorRosterIds();
        if (Array.isArray(sheetRes.deletedRosterIds)) {
          sheetRes.deletedRosterIds.forEach(id => {
            const clean = String(id || '').trim().toLowerCase();
            if (clean) liveDelRoster.add(clean);
          });
        }
        const liveDelReferrers = getLiveDeletedReferrerIds();
        if (Array.isArray(sheetRes.deletedDoctorIds)) {
          sheetRes.deletedDoctorIds.forEach(id => {
            const clean = String(id || '').trim().toLowerCase();
            if (clean) liveDelReferrers.add(clean);
          });
        }

        // Also include any in-flight local pending deletes so they cannot flash back in while retrying
        const pendingTasks = loadPendingDeletes();
        const pendingRejectKeys = new Set<string>();
        pendingTasks.forEach(t => {
          if (t.kind === 'ORDER_DELETE') {
            [t.orderId, t.invoiceNumber, t.barcode].filter(Boolean).forEach(k => {
              const s = String(k).trim().toLowerCase();
              liveDelOrders.add(s);
              const clean = s.replace(/^(atl-ord-|atl-bar-)/i, '').trim();
              if (clean) {
                liveDelOrders.add(clean);
                liveDelOrders.add(`atl-ord-${clean}`);
                liveDelOrders.add(`atl-bar-${clean}`);
              }
            });
          } else if (t.kind === 'ORDER_REJECT_DELETE') {
            [t.orderId, t.invoiceNumber, t.barcode].filter(Boolean).forEach(k => {
              pendingRejectKeys.add(String(k).trim().toLowerCase());
            });
          } else if (t.kind === 'PATIENT_DELETE') {
            liveDelPatients.add(String(t.patientId).trim().toLowerCase());
          } else if (t.kind === 'EXPENSE_DELETE') {
            liveDelExpenses.add(String(t.expenseId).trim().toLowerCase());
          } else if (t.kind === 'APPOINTMENT_DELETE') {
            liveDelAppointments.add(String(t.appointmentId).trim().toLowerCase());
          } else if (t.kind === 'DOCTOR_DELETE') {
            liveDelReferrers.add(String(t.doctorId).trim().toLowerCase());
          } else if (t.kind === 'STAFF_DELETE') {
            liveDelStaff.add(String(t.staffId).trim().toLowerCase());
          } else if (t.kind === 'ROSTER_DELETE') {
            liveDelRoster.add(String(t.doctorId).trim().toLowerCase());
          }
        });

        const pendingSheetOrderMap = new Map<string, { reason?: string; requestedBy?: string; requestedAt?: string }>();
        (sheetRes.pendingDeleteOrders || []).forEach(po => {
          [po.id, po.invoiceNumber, po.barcode].filter(Boolean).forEach(k => {
            const raw = String(k).trim().toLowerCase();
            pendingSheetOrderMap.set(raw, po);
            const clean = raw.replace(/^(atl-ord-|atl-bar-)/i, '').trim();
            if (clean) pendingSheetOrderMap.set(clean, po);
          });
        });

        if (sheetRes.success) {
          // 1. ORDERS
          if (sheetRes.orders !== undefined) {
            const availablePatients = (sheetRes.patients && sheetRes.patients.length > 0) ? sheetRes.patients : patients;
            const rawWithSoftDeleteFlags = (sheetRes.orders || []).map((rawOrd: any) => {
              const rId = String(rawOrd.id || '').trim().toLowerCase();
              const rInv = String(rawOrd.invoiceNumber || '').trim().toLowerCase();
              const rClean = rInv.replace(/^(atl-ord-|atl-bar-)/i, '').trim();
              const isLocallyRejected = pendingRejectKeys.has(rId) || pendingRejectKeys.has(rInv) || pendingRejectKeys.has(rClean);
              const pendingMeta = !isLocallyRejected ? (pendingSheetOrderMap.get(rId) || pendingSheetOrderMap.get(rInv) || pendingSheetOrderMap.get(rClean)) : undefined;
              if (pendingMeta || (rawOrd.isDeleted && rawOrd.deletionPendingApproval && !isLocallyRejected)) {
                return {
                  ...rawOrd,
                  isDeleted: true,
                  deletionPendingApproval: true,
                  deletionReason: rawOrd.deletionReason || pendingMeta?.reason || 'Removed by staff at reception',
                  deletedBy: rawOrd.deletedBy || pendingMeta?.requestedBy || 'Reception',
                  deletedAt: rawOrd.deletedAt || pendingMeta?.requestedAt || ''
                };
              }
              return rawOrd;
            });

            const preSanitized = sanitizeOrdersCollection(rawWithSoftDeleteFlags, availablePatients);
            // Re-attach soft-deletion metadata post-sanitization in case sanitizeOrderRecord trimmed custom fields
            const cleanSheetOrders = preSanitized
              .map((o: any, idx: number) => {
                const orig = rawWithSoftDeleteFlags.find(
                  (r: any) =>
                    (r.invoiceNumber && o.invoiceNumber && String(r.invoiceNumber).trim().toLowerCase() === String(o.invoiceNumber).trim().toLowerCase()) ||
                    (r.id && o.id && String(r.id).trim().toLowerCase() === String(o.id).trim().toLowerCase())
                ) || rawWithSoftDeleteFlags[idx];
                if (orig?.isDeleted && orig?.deletionPendingApproval) {
                  return {
                    ...o,
                    isDeleted: true,
                    deletionPendingApproval: true,
                    deletionReason: orig.deletionReason,
                    deletedBy: orig.deletedBy,
                    deletedAt: orig.deletedAt
                  };
                }
                return o;
              })
              .filter((o: any) => {
                const inv = String(o.invoiceNumber || '').trim().toLowerCase();
                const id = String(o.id || '').trim().toLowerCase();
                return !inv.startsWith('inv-fb-') && !id.includes('inv-fb-') && inv !== 'invoice no' && inv !== 'invoice_no';
              })
              .filter((o: DiagnosticOrder) => {
                return !isOrderBlacklisted(o.id, o.invoiceNumber, o.barcode, liveDelOrders);
              });

            syncDirtyOrderEditsFromStorage();
            setAllOrders(prev => {
              const sanitizedSheetOrders = sanitizeOrdersCollection(cleanSheetOrders, availablePatients).map((so: DiagnosticOrder) => {
                const matched = cleanSheetOrders.find(
                  (c: any) => String(c.id || '').toLowerCase() === String(so.id || '').toLowerCase() || String(c.invoiceNumber || '').toLowerCase() === String(so.invoiceNumber || '').toLowerCase()
                );
                if (matched?.isDeleted && matched?.deletionPendingApproval) {
                  return {
                    ...so,
                    isDeleted: true,
                    deletionPendingApproval: true,
                    deletionReason: matched.deletionReason,
                    deletedBy: matched.deletedBy,
                    deletedAt: matched.deletedAt
                  };
                }
                return so;
              });
              const sheetMap = new Map<string, DiagnosticOrder>();

              sanitizedSheetOrders.forEach(so => {
                const soId = String(so.id || '').trim().toLowerCase();
                const soInv = String(so.invoiceNumber || '').trim().toLowerCase();
                const dirtyEntry =
                  dirtyOrderUpdatesRef.current.get(soId) ||
                  dirtyOrderUpdatesRef.current.get(soInv);
                const mapKey = (so.invoiceNumber || so.id || '').trim().toUpperCase();

                if (dirtyEntry && dirtyEntry.order) {
                  const dOrd = dirtyEntry.order;
                  const sheetPaid = Number(so.paidAmount) || 0;
                  const dirtyPaid = Number(dOrd.paidAmount) || 0;
                  const sheetDue = Number(so.dueAmount) || 0;
                  const dirtyDue = Number(dOrd.dueAmount) || 0;
                  const sheetMode = String(so.paymentMode || '').trim().toLowerCase();
                  const dirtyMode = String(dOrd.paymentMode || '').trim().toLowerCase();
                  const samePatName = String(so.patient?.name || '').trim().toLowerCase() === String(dOrd.patient?.name || '').trim().toLowerCase();
                  const samePatAge = (Number(so.patient?.age) || 0) === (Number(dOrd.patient?.age) || 0);
                  const samePatGender = String(so.patient?.gender || '').trim().toLowerCase() === String(dOrd.patient?.gender || '').trim().toLowerCase();
                  const normDigits = (p?: string) => String(p || '').replace(/\D/g, '').slice(-10);
                  const samePatPhone = normDigits(so.patient?.phone) === normDigits(dOrd.patient?.phone);
                  const normDocCompare = (v?: string) => normalizeDocNameKey(v) || String(v || '').trim().toLowerCase();
                  const sameDoc = normDocCompare(so.referringDoctorName) === normDocCompare(dOrd.referringDoctorName);
                  const sameBeneficiary = normDocCompare(so.commissionBeneficiaryName) === normDocCompare(dOrd.commissionBeneficiaryName);
                  const sameStatus = String(so.status || '').trim().toUpperCase() === String(dOrd.status || '').trim().toUpperCase();
                  const sameTotal = (Number(so.totalAmount) || 0) === (Number(dOrd.totalAmount) || 0);
                  const sameDisc = (Number(so.discountAmount) || 0) === (Number(dOrd.discountAmount) || 0);
                  const sameDiscReason = String(so.discountReason || '').trim().toLowerCase() === String(dOrd.discountReason || '').trim().toLowerCase();
                  const sheetDateNorm = normalizeToYYYYMMDD(so.createdAt || so.appointmentDate);
                  const dirtyDateNorm = normalizeToYYYYMMDD(dOrd.createdAt || dOrd.appointmentDate);
                  const sameDate = !dirtyDateNorm || sheetDateNorm === dirtyDateNorm;
                  const testSig = (arr?: DiagnosticTestItem[]) =>
                    (Array.isArray(arr) ? arr : [])
                      .map(t => String(t?.name || '').trim().toLowerCase())
                      .filter(Boolean)
                      .sort()
                      .join('|');
                  const sameTests =
                    (Array.isArray(so.tests) ? so.tests.length : 0) === (Array.isArray(dOrd.tests) ? dOrd.tests.length : 0) &&
                    testSig(so.tests) === testSig(dOrd.tests);
                  const sameDel = Boolean(so.isDeleted) === Boolean(dOrd.isDeleted) && Boolean(so.deletionPendingApproval) === Boolean(dOrd.deletionPendingApproval);

                  const hasSheetCaughtUp = (
                    sheetPaid === dirtyPaid &&
                    sheetDue === dirtyDue &&
                    (sheetMode === dirtyMode || (sheetMode && dirtyMode && sheetMode.includes(dirtyMode))) &&
                    samePatName &&
                    samePatAge &&
                    samePatGender &&
                    samePatPhone &&
                    sameDoc &&
                    sameBeneficiary &&
                    sameStatus &&
                    sameTotal &&
                    sameDisc &&
                    sameDiscReason &&
                    sameDate &&
                    sameTests &&
                    sameDel
                  );

                  if (hasSheetCaughtUp) {
                    dirtyOrderUpdatesRef.current.delete(soId);
                    dirtyOrderUpdatesRef.current.delete(soInv);
                    savePersistentOrderEdits(dirtyOrderUpdatesRef.current);
                    sheetMap.set(mapKey, { ...so, syncedToGoogleSheets: true });
                  } else {
                    // Sheet is still stale! Strictly KEEP the user's edit / pending delete state
                    sheetMap.set(mapKey, { ...so, ...dOrd, syncedToGoogleSheets: false });
                    if (Date.now() - dirtyEntry.timestamp > 8000) {
                      dirtyEntry.timestamp = Date.now();
                      savePersistentOrderEdits(dirtyOrderUpdatesRef.current);
                      if (dOrd.isDeleted && dOrd.deletionPendingApproval) {
                        requestDeleteOrderInGoogleSheets(dOrd.id, dOrd.invoiceNumber, dOrd.barcode, dOrd.deletionReason, dOrd.deletedByStaffName || (dOrd as any).deletedBy).catch(() => {});
                      } else {
                        syncOrderToGoogleSheets({ ...dOrd, isUpdate: true } as DiagnosticOrder, dOrd.centerCode || selectedCenter.code).catch(() => {});
                      }
                    }
                  }
                } else {
                  sheetMap.set(mapKey, { ...so, syncedToGoogleSheets: true });
                }
              });

              // Preserve ALL local orders that are dirty or not yet confirmed in Google Sheets (never expire unsynced backdated/offline orders!)
              prev.forEach(po => {
                const poId = String(po.id || '').trim().toLowerCase();
                const poInv = String(po.invoiceNumber || '').trim().toLowerCase();
                const poKey = (po.invoiceNumber || po.id || '').trim().toUpperCase();

                if (isOrderBlacklisted(po.id, po.invoiceNumber, po.barcode, liveDelOrders)) {
                  return;
                }

                const dirtyEntry = dirtyOrderUpdatesRef.current.get(poId) || dirtyOrderUpdatesRef.current.get(poInv);
                if (dirtyEntry && dirtyEntry.order) {
                  sheetMap.set(poKey, dirtyEntry.order);
                } else if (!sheetMap.has(poKey)) {
                  // Preserve ALL unsynced local orders regardless of age/backdate until confirmed synced
                  if (!po.syncedToGoogleSheets) {
                    sheetMap.set(poKey, po);
                  }
                } else {
                  const existing = sheetMap.get(poKey);
                  if (existing && !existing.syncedToGoogleSheets) {
                    sheetMap.set(poKey, { ...existing, ...po });
                  }
                }
              });

            const combined = Array.from(sheetMap.values());
            const cleaned = sanitizeOrdersCollection(combined, availablePatients);
            try {
              localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(cleaned));
            } catch (e) {
              console.warn(e);
            }
            return cleaned;
          });
        }

        // 2. PATIENTS (Preserve pending unsynced local patient edits until confirmed in cloud)
        if (sheetRes.patients !== undefined) {
          setPatients(prev => {
            const pMap = new Map<string, Patient>();
            (sheetRes.patients || []).forEach((p: Patient) => {
              const k = String(p.id || '').trim().toLowerCase();
              if (k && !liveDelPatients.has(k)) pMap.set(k, p);
            });
            prev.forEach(lp => {
              const k = String(lp.id || '').trim().toLowerCase();
              if (k && !liveDelPatients.has(k) && (!pMap.has(k) || lp.syncedToGoogleSheets === false)) {
                pMap.set(k, lp);
              }
            });
            const mergedPatients = Array.from(pMap.values());
            try {
              localStorage.setItem(`${STORAGE_PREFIX}PATIENTS`, JSON.stringify(mergedPatients));
            } catch (e) {
              console.warn(e);
            }
            return mergedPatients;
          });
        }

        // 3. EXPENSES (Preserve unsynced local expenses until synced)
        if (sheetRes.expenses !== undefined) {
          setAllExpenses(prev => {
            const eMap = new Map<string, OperatingExpense>();
            (sheetRes.expenses || []).forEach((e: OperatingExpense) => {
              const k = String(e.id || '').trim().toLowerCase();
              if (k && !liveDelExpenses.has(k)) eMap.set(k, e);
            });
            prev.forEach(le => {
              const k = String(le.id || '').trim().toLowerCase();
              if (k && !liveDelExpenses.has(k) && (!eMap.has(k) || le.syncedToGoogleSheets === false)) {
                eMap.set(k, le);
              }
            });
            const mergedExpenses = Array.from(eMap.values());
            try {
              localStorage.setItem(`${STORAGE_PREFIX}EXPENSES`, JSON.stringify(mergedExpenses));
            } catch (e) {
              console.warn(e);
            }
            return mergedExpenses;
          });
        }

        // 4. REFERRING DOCTORS (Protect pending/dirty Super Admin beneficiary & commission edits from being overwritten)
        if (sheetRes.doctors !== undefined) {
          const rawDocs = (sheetRes.doctors || []).filter((d: ReferringDoctor) => !liveDelReferrers.has(String(d.id || '').trim().toLowerCase()));
          const hasReferrerSheetCaughtUp = (sheetDoc: ReferringDoctor, dirtyDoc: ReferringDoctor): boolean => {
            const normStr = (v?: string) => String(v || '').trim().toLowerCase();
            return (
              normStr(sheetDoc.name) === normStr(dirtyDoc.name) &&
              normStr(sheetDoc.status) === normStr(dirtyDoc.status) &&
              (Number(sheetDoc.commissionPct) || 0) === (Number(dirtyDoc.commissionPct) || 0) &&
              (Number(sheetDoc.payoutPaid) || 0) === (Number(dirtyDoc.payoutPaid) || 0) &&
              normStr(sheetDoc.affiliationType || 'SELF') === normStr(dirtyDoc.affiliationType || 'SELF') &&
              normStr(sheetDoc.organizationName) === normStr(dirtyDoc.organizationName) &&
              normStr(sheetDoc.hospital) === normStr(dirtyDoc.hospital) &&
              normStr(sheetDoc.specialty) === normStr(dirtyDoc.specialty) &&
              normStr(sheetDoc.qualification) === normStr(dirtyDoc.qualification) &&
              normStr(sheetDoc.registrationNo) === normStr(dirtyDoc.registrationNo) &&
              normStr(sheetDoc.phone) === normStr(dirtyDoc.phone) &&
              normStr(sheetDoc.email) === normStr(dirtyDoc.email)
            );
          };

          const mergedDocMap = new Map<string, ReferringDoctor>();
          rawDocs.forEach((sd: ReferringDoctor) => {
            const sdIdKey = `id:${String(sd.id || '').trim().toLowerCase()}`;
            const sdNameKey = `name:${String(sd.name || '').toLowerCase().replace(/^(dr\.?|doctor|mr\.?|mrs\.?|ms\.?)\s*/i, '').replace(/[^a-z0-9]/g, '').trim()}`;
            const dirtyEntry =
              dirtyReferrerUpdatesRef.current.get(sdIdKey) ||
              dirtyReferrerUpdatesRef.current.get(sdNameKey);

            if (dirtyEntry && dirtyEntry.doctor) {
              if (hasReferrerSheetCaughtUp(sd, dirtyEntry.doctor)) {
                clearReferrerDirty(dirtyEntry.doctor);
                mergedDocMap.set(sd.id || sdNameKey, sd);
              } else {
                const kept = { ...sd, ...dirtyEntry.doctor };
                mergedDocMap.set(kept.id || sdNameKey, kept);
                if (Date.now() - dirtyEntry.timestamp > 8000) {
                  dirtyEntry.timestamp = Date.now();
                  savePersistentReferrerEdits(dirtyReferrerUpdatesRef.current);
                  syncReferringDoctorToGoogleSheets(kept).catch(() => {});
                }
              }
            } else {
              mergedDocMap.set(sd.id || sdNameKey, sd);
            }
          });

          // Preserve newly created or renamed dirty referrers not yet returned in sheetRes.doctors
          dirtyReferrerUpdatesRef.current.forEach(entry => {
            const dDoc = entry.doctor;
            if (!dDoc || liveDelReferrers.has(String(dDoc.id || '').trim().toLowerCase())) return;
            const dNameNorm = normalizeDocNameKey(dDoc.name);
            const alreadyPresent = Array.from(mergedDocMap.values()).some(
              existing =>
                (dDoc.id && existing.id === dDoc.id) ||
                (dNameNorm.length >= 2 && normalizeDocNameKey(existing.name) === dNameNorm)
            );
            if (!alreadyPresent) {
              mergedDocMap.set(dDoc.id || `name:${dNameNorm}`, dDoc);
              if (Date.now() - entry.timestamp > 8000) {
                entry.timestamp = Date.now();
                savePersistentReferrerEdits(dirtyReferrerUpdatesRef.current);
                syncReferringDoctorToGoogleSheets(dDoc).catch(() => {});
              }
            }
          });

          const cleanDocs = deduplicateAndCleanReferrers(Array.from(mergedDocMap.values()));
          referrersRef.current = cleanDocs;
          setReferrers(cleanDocs);
          try {
            localStorage.setItem(`${STORAGE_PREFIX}REFERRERS`, JSON.stringify(cleanDocs));
          } catch (e) {
            console.warn(e);
          }
        }

        // 5. APPOINTMENTS (Preserve local unsynced appointments)
        if (sheetRes.appointments !== undefined) {
          setAllAppointments(prev => {
            const aMap = new Map<string, PatientAppointment>();
            (sheetRes.appointments || []).forEach((a: PatientAppointment) => {
              const k = String(a.id || '').trim().toLowerCase();
              if (k && !liveDelAppointments.has(k)) {
                aMap.set(k, {
                  ...a,
                  appointmentTime: a.appointmentTime ? convert24To12HourTime(a.appointmentTime) : a.appointmentTime
                });
              }
            });
            prev.forEach(la => {
              const k = String(la.id || '').trim().toLowerCase();
              if (k && !liveDelAppointments.has(k) && (!aMap.has(k) || (la as any).syncedToGoogleSheets === false)) {
                aMap.set(k, la);
              }
            });
            const mergedApts = Array.from(aMap.values());
            try {
              localStorage.setItem(`${STORAGE_PREFIX}APPOINTMENTS`, JSON.stringify(mergedApts));
            } catch (e) {
              console.warn(e);
            }
            return mergedApts;
          });
        }

        // 6. STAFF (Never persist plaintext passwords to localStorage)
        if (sheetRes.staff !== undefined) {
          const cleanStaff = (sheetRes.staff || [])
            .filter((s: StaffEmployee) => !liveDelStaff.has(String(s.id || '').trim().toLowerCase()))
            .map(s => ({
              ...s,
              password: '',
              shiftStartTime: s.shiftStartTime ? convert24To12HourTime(s.shiftStartTime) : s.shiftStartTime,
              shiftEndTime: s.shiftEndTime ? convert24To12HourTime(s.shiftEndTime) : s.shiftEndTime
            }));
          const cleanedStaff = stripPasswordsFromStaffList(deduplicateAndCleanStaff(cleanStaff));
          setStaff(cleanedStaff);
          try {
            localStorage.setItem(`${STORAGE_PREFIX}STAFF`, JSON.stringify(cleanedStaff));
          } catch (e) {
            console.warn(e);
          }
        }

        // 7. DOCTOR ROSTER
        if (sheetRes.doctorRoster !== undefined) {
          const cleanRoster = (sheetRes.doctorRoster || []).filter((d: DoctorRosterItem) => {
            const idLower = String(d.id || '').trim().toLowerCase();
            const nameLower = String(d.name || '').trim().toLowerCase();
            if (liveDelRoster.has(idLower)) return false;
            if (idLower.startsWith('doc-ros-0')) return false;
            if (nameLower.includes('rahul sharma') || nameLower.includes('sameer khan')) return false;
            return true;
          });
          setDoctorRoster(cleanRoster);
          try {
            localStorage.setItem(`${STORAGE_PREFIX}DOCTOR_ROSTER`, JSON.stringify(cleanRoster));
          } catch (e) {
            console.warn(e);
          }
        }

        // 8. DIAGNOSTIC REPORTS (Lab Tech drafts & authorized reports across all PCs)
        if (sheetRes.reports !== undefined) {
          totalNewOrUpdated += (sheetRes.reports || []).length;
          setReports(prev => {
            const mergedMap = new Map<string, DiagnosticReport>();

            (sheetRes.reports || []).forEach((sr: DiagnosticReport) => {
              const key = getReportIdentityKey(sr);
              const dirty =
                dirtyReportUpdatesRef.current.get(key) ||
                dirtyReportUpdatesRef.current.get(String(sr.id || '').trim().toLowerCase());
              const enrichedSheet = enrichReportSignatureFromStaff(sr, staffRef.current);
              if (dirty && dirty.report) {
                const dRep = dirty.report;
                const hasSheetCaughtUp =
                  dRep.status === sr.status &&
                  (dRep.findingsHtml || '') === (sr.findingsHtml || '') &&
                  (dRep.impression || '') === (sr.impression || '') &&
                  (dRep.recommendations || '') === (sr.recommendations || '') &&
                  (dRep.doctorName || '') === (sr.doctorName || '');
                if (hasSheetCaughtUp) {
                  dirtyReportUpdatesRef.current.delete(key);
                  dirtyReportUpdatesRef.current.delete(String(sr.id || '').trim().toLowerCase());
                  savePersistentReportEdits(dirtyReportUpdatesRef.current);
                  mergedMap.set(key, enrichedSheet);
                } else {
                  mergedMap.set(key, dRep);
                  if (Date.now() - dirty.timestamp > 8000) {
                    dirty.timestamp = Date.now();
                    savePersistentReportEdits(dirtyReportUpdatesRef.current);
                    syncReportToGoogleSheets(dRep).catch(() => {});
                  }
                }
              } else {
                mergedMap.set(key, enrichedSheet);
              }
            });

            prev.forEach(pr => {
              const key = getReportIdentityKey(pr);
              if (!mergedMap.has(key)) {
                mergedMap.set(key, pr);
              }
            });

            dirtyReportUpdatesRef.current.forEach(entry => {
              const key = getReportIdentityKey(entry.report);
              if (!mergedMap.has(key)) {
                mergedMap.set(key, entry.report);
              }
            });

            const combinedReports = Array.from(mergedMap.values());
            reportsRef.current = combinedReports;
            try {
              localStorage.setItem(`${STORAGE_PREFIX}REPORTS`, JSON.stringify(combinedReports));
            } catch (e) {
              console.warn(e);
            }
            return combinedReports;
          });
        }
        } else {
          setCloudSyncStatus('OFFLINE');
          return {
            success: false,
            count: 0,
            message: sheetRes.message || 'Failed to fetch from Google Sheets'
          };
        }

        setLastCloudSyncTime(new Date().toISOString());
        setCloudSyncStatus('SYNCED');

        // Fetch and merge cloud audit logs so all devices see consistent staff & order activity
        fetchAuditLogsFromGoogleSheets()
          .then(audRes => {
            if (!audRes.success || audRes.activities.length === 0) return;
            setActivities(prev => {
              const byId = new Map<string, ActivityLogItem>();
              const seenOrderCreatedInv = new Set<string>();
              const addEntry = (item: ActivityLogItem, preferCloud: boolean) => {
                if (!item || !item.id) return;
                if (item.actionType === 'ORDER_CREATED') {
                  const inv = String(
                    item.metadata?.invoiceNumber ||
                      (String(item.details || '').match(/ATLS\d+\.\d+/i)?.[0] || '')
                  )
                    .trim()
                    .toUpperCase();
                  if (inv) {
                    if (seenOrderCreatedInv.has(inv) && item.id.startsWith('act-sync-')) return;
                    seenOrderCreatedInv.add(inv);
                  }
                }
                if (!byId.has(item.id) || preferCloud) {
                  byId.set(item.id, item);
                }
              };
              // Prefer real cloud audit entries first, then local entries (skipping duplicate synthesized entries)
              audRes.activities.forEach(a => addEntry(a, true));
              prev.forEach(a => addEntry(a, false));
              const merged = Array.from(byId.values())
                .sort((a, b) => (new Date(b.timestamp).getTime() || 0) - (new Date(a.timestamp).getTime() || 0))
                .slice(0, 1000);
              try {
                localStorage.setItem(`${STORAGE_PREFIX}ACTIVITIES`, JSON.stringify(merged));
              } catch {}
              return merged;
            });
          })
          .catch(() => {});

        // Only log SYNC_PERFORMED on explicit manual syncs so background auto-pulls don't flood the activity log
        if (forceNotify) {
          logActivity(
            'SYNC_PERFORMED',
            `Pulled records from Google Sheets (${totalNewOrUpdated} new/updated entries)`
          );
        }

        return {
          success: true,
          count: totalNewOrUpdated,
          message: `Successfully pulled ${totalNewOrUpdated} records from Google Sheets!`
        };
      } catch (err: any) {
        setCloudSyncStatus('OFFLINE');
        return {
          success: false,
          count: 0,
          message: `Failed to pull from Google Sheets: ${err.message || 'Network error'}`
        };
      } finally {
        isPullInFlightRef.current = null;
      }
    };

    const promise = execPull();
    isPullInFlightRef.current = promise;
    return promise;
  };

  // Automated debounced backup to Google Sheets disabled to prevent overwriting Google Sheets with stale browser cache and avoid lock contention
  const triggerDebouncedFullBackupToSheets = React.useCallback((_delayMs?: number, _overrideStaff?: StaffEmployee[]) => {
    // No-op: Data is synced atomically per action and pulled from Google Sheets
  }, []);

  const triggerFullTwoWaySync = async (forceNotify: boolean = true): Promise<{ success: boolean; message: string }> => {
    if (!navigator.onLine) {
      return { success: false, message: 'Device is offline' };
    }
    setCloudSyncStatus('SYNCING');
    try {
      // Pull latest directly from Google Sheets (Google Sheets is single source of truth)
      const res = await pullOrdersFromGoogleSheets(forceNotify);
      return { success: res.success, message: res.message };
    } catch (err: any) {
      setCloudSyncStatus('OFFLINE');
      return { success: false, message: `Sync error: ${err.message || 'Network issue'}` };
    }
  };

  // Automatic startup self-healing cleaner: Run deduplication immediately on boot
  useEffect(() => {
    setAllOrders(prev => {
      const cleaned = sanitizeOrdersCollection(prev, patients);
      if (cleaned.length !== prev.length) {
        try {
          localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(cleaned));
        } catch (e) {
          console.warn(e);
        }
        pushCurrentStateToCloud({ orders: cleaned });
      }
      return cleaned;
    });
  }, [patients]);

  // Automatic startup doctor roster cleaner: Purge test/mock doctors on boot without React setState side effects
  useEffect(() => {
    const badDoctors = rosterRef.current.filter(d => {
      const idLower = String(d.id || '').trim().toLowerCase();
      const nameLower = String(d.name || '').trim().toLowerCase();
      return idLower.startsWith('doc-ros-0') || nameLower.includes('rahul sharma') || nameLower.includes('sameer khan');
    });

    if (badDoctors.length > 0) {
      const badIds = badDoctors.map(d => d.id);
      const newDeleted = Array.from(new Set([...deletedRosterRef.current, ...badIds]));
      setDeletedDoctorRosterIds(newDeleted);
      try {
        localStorage.setItem(`${STORAGE_PREFIX}DELETED_DOCTOR_ROSTER_IDS`, JSON.stringify(newDeleted));
      } catch {}
      badIds.forEach(id => {
        deleteDoctorRosterFromGoogleSheets(id).catch(() => {});
      });
      const cleaned = rosterRef.current.filter(d => !badIds.includes(d.id));
      rosterRef.current = cleaned;
      setDoctorRoster(cleaned);
      try {
        localStorage.setItem(`${STORAGE_PREFIX}DOCTOR_ROSTER`, JSON.stringify(cleaned));
      } catch {}
    }
  }, []);

  // Auto-backfill: Ensure every active order in the system has a corresponding activity audit entry
  useEffect(() => {
    if (allOrders.length === 0) return;
    setActivities(prev => {
      const existingInvoices = new Set<string>();
      prev.forEach(a => {
        if (a.actionType === 'ORDER_CREATED') {
          if (a.metadata?.invoiceNumber) existingInvoices.add(String(a.metadata.invoiceNumber).trim().toUpperCase());
          const invMatch = String(a.details || '').match(/ATLS\d+\.\d+/i);
          if (invMatch) existingInvoices.add(invMatch[0].toUpperCase());
        }
      });

      const missingActs: ActivityLogItem[] = [];
      allOrders.forEach(ord => {
        const inv = String(ord.invoiceNumber || '').trim().toUpperCase();
        if (inv && !existingInvoices.has(inv) && !ord.isDeleted && !ord.deletionPendingApproval) {
          existingInvoices.add(inv);
          missingActs.push(synthesizeOrderActivity(ord));
        }
      });

      if (missingActs.length > 0) {
        const sorted = [...missingActs, ...prev]
          .sort((a, b) => (new Date(b.timestamp).getTime() || 0) - (new Date(a.timestamp).getTime() || 0))
          .slice(0, 1000);
        try {
          localStorage.setItem(`${STORAGE_PREFIX}ACTIVITIES`, JSON.stringify(sorted));
        } catch (e) {
          console.warn(e);
        }
        return sorted;
      }
      return prev;
    });
  }, [allOrders]);

  const latestSyncQueueRef = React.useRef(syncOfflineQueue);
  latestSyncQueueRef.current = syncOfflineQueue;
  const latestPullOrdersRef = React.useRef(pullOrdersFromGoogleSheets);
  latestPullOrdersRef.current = pullOrdersFromGoogleSheets;
  const latestFullSyncRef = React.useRef(triggerFullTwoWaySync);
  latestFullSyncRef.current = triggerFullTwoWaySync;

  // Multi-Device, Browser Storage & Google Sheets Continuous 10-Second Synchronization Engine (only while authenticated as staff)
  useEffect(() => {
    const canSyncCloudData = () =>
      Boolean(isAuthenticated && currentRole !== 'PATIENT' && getAuthSessionToken());

    // 1. Initial pull on startup / login from Google Sheets
    if (canSyncCloudData()) {
      latestPullOrdersRef.current(false).catch(() => {});
    }

    // 2. Auto-pull when window gains focus or switching back to the tab
    const handleFocus = () => {
      if (navigator.onLine && canSyncCloudData()) {
        latestSyncQueueRef.current().then(() => latestPullOrdersRef.current(false)).catch(() => {});
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && navigator.onLine && canSyncCloudData()) {
        latestSyncQueueRef.current().then(() => latestPullOrdersRef.current(false)).catch(() => {});
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // 3. Automated 10-second continuous synchronization loop (sync outbound queue/deletes BEFORE pulling cloud state)
    let isSyncActive = false;
    const intervalId = setInterval(async () => {
      if (navigator.onLine && canSyncCloudData() && !isSyncActive) {
        isSyncActive = true;
        try {
          await latestSyncQueueRef.current();
          await latestPullOrdersRef.current(false);
        } catch (e) {
          console.warn('Auto sync tick error:', e);
        } finally {
          isSyncActive = false;
        }
      }
    }, 10000);

    // 4. Instant cross-tab sync on the same computer via localStorage event
    const handleStorage = (e: StorageEvent) => {
      if (e.key === `${STORAGE_PREFIX}PENDING_ORDER_EDITS`) {
        syncDirtyOrderEditsFromStorage();
      }
      if (e.key === `${STORAGE_PREFIX}ORDERS` && e.newValue) {
        try {
          syncDirtyOrderEditsFromStorage();
          const parsedOrders: DiagnosticOrder[] = JSON.parse(e.newValue);
          if (Array.isArray(parsedOrders)) {
            const overlaid = parsedOrders.map(ord => {
              const d =
                dirtyOrderUpdatesRef.current.get(String(ord.id || '').trim().toLowerCase()) ||
                dirtyOrderUpdatesRef.current.get(String(ord.invoiceNumber || '').trim().toLowerCase());
              return d && d.order ? { ...ord, ...d.order } : ord;
            });
            setAllOrders(overlaid);
          }
        } catch {}
      }
      if (e.key === `${STORAGE_PREFIX}PATIENTS` && e.newValue) {
        try {
          setPatients(JSON.parse(e.newValue));
        } catch {}
      }
      if (e.key === `${STORAGE_PREFIX}EXPENSES` && e.newValue) {
        try {
          setAllExpenses(JSON.parse(e.newValue));
        } catch {}
      }
      if (e.key === `${STORAGE_PREFIX}APPOINTMENTS` && e.newValue) {
        try {
          setAllAppointments(JSON.parse(e.newValue));
        } catch {}
      }
      if (e.key === `${STORAGE_PREFIX}REFERRERS` && e.newValue) {
        try {
          setReferrers(deduplicateAndCleanReferrers(JSON.parse(e.newValue)));
        } catch {}
      }
      if (e.key === `${STORAGE_PREFIX}REPORTS` && e.newValue) {
        try {
          setReports(JSON.parse(e.newValue));
        } catch {}
      }
      if (e.key === `${STORAGE_PREFIX}STAFF` && e.newValue) {
        try {
          setStaff(JSON.parse(e.newValue));
        } catch {}
      }
      if (e.key === `${STORAGE_PREFIX}ACTIVITIES` && e.newValue) {
        try {
          setActivities(JSON.parse(e.newValue));
        } catch {}
      }
      if (e.key === `${STORAGE_PREFIX}DOCTOR_ROSTER` && e.newValue) {
        try {
          setDoctorRoster(JSON.parse(e.newValue));
        } catch {}
      }
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearInterval(intervalId);
      window.removeEventListener('storage', handleStorage);
    };
  }, [isAuthenticated, currentRole]);

  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      setCloudSyncStatus('SYNCING');
      logActivity('SYNC_PERFORMED', 'Connection restored. Synchronizing live with Google Sheets...');

      await latestSyncQueueRef.current();

      try {
        const rateRes = await fetchTestsFromGoogleSheets();
        if (rateRes.success && rateRes.tests && rateRes.tests.length > 0) {
          const sanitized = rateRes.tests.map(t => ({
            ...t,
            subDepartment: t.subDepartment || resolveTestSubDepartment(t)
          }));
          setTests(sanitized);
        }
      } catch {}

      if (getAuthSessionToken()) {
        await latestPullOrdersRef.current(true);
        await latestFullSyncRef.current(false);
      }

      setCloudSyncStatus('SYNCED');
    };

    const handleOffline = () => {
      setIsOnline(false);
      setCloudSyncStatus('OFFLINE');
      logActivity('SYNC_PERFORMED', 'Internet connection lost. Offline queue active until connection is restored.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const updateGoogleSheetsUrl = (newUrl: string) => {
    try {
      const clean = newUrl.trim();
      setGoogleSheetsUrl(clean);
      setGoogleSheetsConfig(prev => ({ ...prev, webAppUrl: clean }));
      logActivity('SYNC_PERFORMED', `Updated Google Sheets Web App endpoint to: ${clean.slice(0, 35)}...`);
      pullOrdersFromGoogleSheets(true).catch(() => {});
    } catch (e) {
      console.warn(e);
    }
  };

  const [activePatientUHID, setActivePatientUHID] = useState<string | undefined>(undefined);
  const [activeReferrerId, setActiveReferrerId] = useState<string | undefined>(undefined);
  const [activeReportToView, setActiveReportToView] = useState<DiagnosticReport | undefined>(undefined);

  const currentStaff = staff.find(s => s.id === currentStaffId);

  useEffect(() => {
    if (currentRole !== 'SUPER_ADMIN' && currentStaff) {
      const assigned = centers.find(c => c.id === currentStaff.assignedCenterId);
      if (assigned) {
        setSelectedCenter(assigned);
      }
    }
  }, [currentStaffId, currentRole, currentStaff, centers]);

  const isCenterLocked = currentRole !== 'SUPER_ADMIN';

  const hasPermission = React.useCallback(
    (perm: keyof StaffPermissions): boolean => {
      if (currentRole === 'SUPER_ADMIN' || currentUser?.role === 'SUPER_ADMIN') return true;
      if (currentUser?.permissions && currentUser.permissions[perm] !== undefined) {
        return Boolean(currentUser.permissions[perm]);
      }
      if (currentStaff?.permissions && currentStaff.permissions[perm] !== undefined) {
        return Boolean(currentStaff.permissions[perm]);
      }
      return Boolean(getDefaultRolePermissions(currentRole)[perm]);
    },
    [currentRole, currentUser, currentStaff]
  );

  // Server-authenticated Login (Zero client-side password secrets or hardcoded backdoors)
  const login = async (userIn: string, passIn: string): Promise<{ success: boolean; error?: string }> => {
    const u = (userIn || '').trim();
    const p = (passIn || '').trim();
    if (!u || !p) {
      return { success: false, error: 'Please enter both username and password.' };
    }

    const recordLoginSuccess = (authUser: AuthUser, staffEmp?: StaffEmployee) => {
      if (authUser.sessionToken) {
        setAuthSessionToken(authUser.sessionToken);
      }
      setCurrentUser(authUser);
      setCurrentRole(authUser.role);
      if (authUser.staffId) {
        setCurrentStaffId(authUser.staffId);
      }
      try {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authUser));
      } catch (e) {
        console.error(e);
      }

      if (staffEmp) {
        const loginNow = new Date().toISOString();
        setStaff(prev => {
          const next = prev.map(s => s.id === staffEmp.id ? {
            ...s,
            isLoggedIn: true,
            lastLoginAt: loginNow,
            password: ''
          } : s);
          try {
            localStorage.setItem(`${STORAGE_PREFIX}STAFF`, JSON.stringify(stripPasswordsFromStaffList(next)));
          } catch {}
          return next;
        });
      }

      if (authUser.role !== 'PATIENT') {
        const newAttLog: StaffAttendanceLog = {
          id: `att-${Date.now()}`,
          staffId: authUser.staffId || authUser.username,
          staffName: authUser.name,
          role: authUser.designation || authUser.role,
          centerId: authUser.assignedCenterId || selectedCenter.id,
          centerCode: selectedCenter.code,
          loginAt: new Date().toISOString(),
          status: 'ONLINE'
        };
        setAttendanceLogs(prev => [newAttLog, ...prev]);
        syncStaffAttendanceToGoogleSheets(newAttLog).catch((err: any) => console.warn('Attendance sync error:', err));
        if (staffEmp) {
          syncStaffToGoogleSheets({ ...staffEmp, password: '', isLoggedIn: true, lastLoginAt: newAttLog.loginAt }).catch(() => {});
        }
      }

      logActivity('STAFF_LOGIN', `${authUser.name} (${authUser.designation}) signed in`, {
        username: authUser.username,
        role: authUser.role
      });
    };

    const serverRes = await authenticateStaffWithGoogleSheets(u, p);
    if (serverRes.success && serverRes.user && serverRes.token) {
      const authenticatedUser: AuthUser = {
        ...serverRes.user,
        sessionToken: serverRes.token
      };
      const matchedEmp = staffRef.current.find(
        s => s.id === authenticatedUser.staffId || (s.username || '').toLowerCase() === authenticatedUser.username.toLowerCase()
      );
      recordLoginSuccess(authenticatedUser, matchedEmp);
      latestPullOrdersRef.current(false).catch(() => {});
      return { success: true };
    }

    return {
      success: false,
      error: serverRes.offline
        ? 'Cannot reach Atlas authentication server while offline. Connect to internet to verify credentials.'
        : (serverRes.message || 'Invalid username or password.')
    };
  };

  // Patient Self-Service Lookup (Requires UHID/Bill ID + Registered 10-digit Mobile)
  const loginPatientPortal = async (
    query: string,
    phone: string
  ): Promise<{ success: boolean; error?: string; orders?: DiagnosticOrder[]; reports?: DiagnosticReport[] }> => {
    const cleanQuery = String(query || '').trim();
    const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);
    if (cleanQuery.length < 4 || cleanPhone.length !== 10) {
      return {
        success: false,
        error: 'Enter your Bill / UHID number and exact 10-digit registered mobile number.'
      };
    }

    const res = await lookupPatientReportsInGoogleSheets(cleanQuery, cleanPhone);
    if (res.success && res.orders.length > 0) {
      setAllOrders(prev => {
        const merged = new Map<string, DiagnosticOrder>();
        prev.forEach(o => merged.set(o.id, o));
        res.orders.forEach(o => merged.set(o.id, o));
        return Array.from(merged.values());
      });
      if (res.reports.length > 0) {
        setReports(prev => {
          const merged = new Map<string, DiagnosticReport>();
          prev.forEach(r => merged.set(getReportIdentityKey(r), r));
          res.reports.forEach(r => merged.set(getReportIdentityKey(r), r));
          return Array.from(merged.values());
        });
      }
      const primaryOrder = res.orders[0];
      const patUhid = primaryOrder.patientId || primaryOrder.patient?.id || '';
      const patName = primaryOrder.patient?.name || 'Patient Portal User';
      const patientAuthUser: AuthUser = {
        username: `patient:${patUhid || primaryOrder.invoiceNumber}`,
        name: patName,
        role: 'PATIENT',
        designation: 'Patient Report Viewer',
        staffId: patUhid
      };
      setAuthSessionToken(null);
      setCurrentUser(patientAuthUser);
      setCurrentRole('PATIENT');
      setActivePatientUHID(patUhid || primaryOrder.invoiceNumber);
      try {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(patientAuthUser));
      } catch {}
      return { success: true, orders: res.orders, reports: res.reports };
    }

    return {
      success: false,
      error: res.message || 'No matching diagnostic record found for those details.'
    };
  };

  const logout = () => {
    if (currentUser?.staffId && currentRole !== 'PATIENT') {
      const now = new Date().toISOString();
      const targetStaff = staffRef.current.find(s => s.id === currentUser.staffId);
      const openAtt = attendanceLogs.find(a => a.staffId === currentUser.staffId && a.status === 'ONLINE');

      let addedHours = 0;
      if (openAtt) {
        const mins = Math.max(1, Math.round((new Date(now).getTime() - new Date(openAtt.loginAt).getTime()) / 60000));
        addedHours = Math.round((mins / 60) * 10) / 10;
      }

      if (targetStaff) {
        const updatedStaffRecord: StaffEmployee = {
          ...targetStaff,
          password: '',
          isLoggedIn: false,
          lastLogoutAt: now,
          workedHoursThisMonth: Math.round(((targetStaff.workedHoursThisMonth || 0) + addedHours) * 10) / 10,
          totalShiftsCompleted: (targetStaff.totalShiftsCompleted || 0) + (addedHours >= 4 ? 1 : 0)
        };
        setStaff(prev => {
          const next = prev.map(s => (s.id === targetStaff.id ? updatedStaffRecord : s));
          try {
            localStorage.setItem(`${STORAGE_PREFIX}STAFF`, JSON.stringify(stripPasswordsFromStaffList(next)));
          } catch {}
          return next;
        });
        syncStaffToGoogleSheets(updatedStaffRecord).catch(() => {});
      }

      if (openAtt) {
        const loginTime = new Date(openAtt.loginAt).getTime();
        const logoutTime = new Date(now).getTime();
        const duration = Math.max(1, Math.round((logoutTime - loginTime) / 60000));
        const closedLog: StaffAttendanceLog = {
          ...openAtt,
          logoutAt: now,
          durationMinutes: duration,
          status: 'LOGGED_OUT'
        };
        setAttendanceLogs(prev => prev.map(att => (att.id === openAtt.id ? closedLog : att)));
        syncStaffAttendanceToGoogleSheets(closedLog).catch((err: any) => console.warn('Attendance sync error:', err));
      }

      logActivity('STAFF_LOGOUT', `${currentUser.name} signed out of session`, {
        staffId: currentUser.staffId
      });
    }

    setAuthSessionToken(null);
    setActivePatientUHID(undefined);
    setActiveReferrerId(undefined);
    setActiveReportToView(undefined);
    setOrderBeingEdited(null);
    setCurrentUser(null);
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch (e) {
      console.error(e);
    }
  };

  const orders = useMemo(() => {
    const activeOrders = allOrders.filter(o => !o.deletionPendingApproval && !o.isDeleted);
    if (currentRole === 'SUPER_ADMIN') {
      return activeOrders;
    }
    const cleanSelId = String(selectedCenter.id || '').trim().toLowerCase();
    const cleanSelCode = String(selectedCenter.code || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    const isMainBranch = selectedCenter.isMain || cleanSelCode.includes('main') || cleanSelId === 'cnt-01';

    return activeOrders.filter(o => {
      if (!o.centerId && !o.centerCode) return true;
      if (o.centerId === 'ALL') return true;
      const oId = String(o.centerId || '').trim().toLowerCase();
      const oCode = String(o.centerCode || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');

      // Direct match on id or normalized code
      if (oId === cleanSelId || oCode === cleanSelCode) return true;
      // Main branch match
      if (isMainBranch && (oCode.includes('main') || oId === 'cnt-01' || !oCode)) return true;
      return false;
    });
  }, [allOrders, currentRole, selectedCenter]);

  const activePatients = useMemo(() => {
    return patients.filter(p => !p.deletionPendingApproval && !p.isDeleted);
  }, [patients]);

  const expenses = useMemo(() => {
    const activeExp = allExpenses.filter(e => !e.deletionPendingApproval && !e.isDeleted);
    if (currentRole === 'SUPER_ADMIN') {
      return activeExp;
    }
    return activeExp.filter(e => e.centerId === selectedCenter.id);
  }, [allExpenses, currentRole, selectedCenter]);

  const appointments = useMemo(() => {
    const active = allAppointments.filter(a => !a.isDeleted && !a.deletionPendingApproval);
    if (currentRole === 'SUPER_ADMIN') {
      return active;
    }
    return active.filter(a => a.centerId === selectedCenter.id);
  }, [allAppointments, currentRole, selectedCenter]);

  // Pending Deletions List for Super Admin Approval Gate
  const pendingDeletions = useMemo<PendingDeletionItem[]>(() => {
    const list: PendingDeletionItem[] = [];

    // Orders pending deletion
    allOrders.forEach(o => {
      if (o.deletionPendingApproval) {
        list.push({
          id: o.id,
          entityType: 'ORDER',
          title: `Invoice #${o.invoiceNumber} (${o.patient?.name || 'Patient'})`,
          subtitle: `Tests: ${(o.tests || []).map(t => t.name).join(', ')} • Status: ${o.status}`,
          centerId: o.centerId,
          centerCode: o.centerCode,
          amount: o.totalAmount,
          requestedBy: o.deletedByStaffName || 'Staff Member',
          requestedAt: o.deletionRequestedAt || o.createdAt,
          reason: o.deletionReason || 'Staff deletion request',
          rawItem: o
        });
      }
    });

    // Patients pending deletion
    patients.forEach(p => {
      if (p.deletionPendingApproval) {
        list.push({
          id: p.id,
          entityType: 'PATIENT',
          title: `UHID: ${p.id} - ${p.name}`,
          subtitle: `Age: ${p.age}Y/${p.gender} • Mobile: ${p.phone}`,
          requestedBy: p.deletedByStaffName || 'Staff Member',
          requestedAt: p.deletionRequestedAt || p.registeredAt,
          reason: p.deletionReason || 'Staff deletion request',
          rawItem: p
        });
      }
    });

    // Expenses pending deletion
    allExpenses.forEach(e => {
      if (e.deletionPendingApproval) {
        list.push({
          id: e.id,
          entityType: 'EXPENSE',
          title: `Voucher #${e.receiptNo || e.id} - ${e.title}`,
          subtitle: `Category: ${e.category} • Paid To: ${e.paidTo}`,
          centerId: e.centerId,
          amount: e.amount,
          requestedBy: e.deletedByStaffName || 'Staff Member',
          requestedAt: e.deletionRequestedAt || e.date,
          reason: e.deletionReason || 'Staff deletion request',
          rawItem: e
        });
      }
    });

    // Appointments pending deletion
    allAppointments.forEach(a => {
      if (a.deletionPendingApproval) {
        list.push({
          id: a.id,
          entityType: 'APPOINTMENT',
          title: `Appointment #${a.id} - ${a.patientName}`,
          subtitle: `Date: ${a.appointmentDate} ${a.appointmentTime} • Tests: ${(a.testsRequested || []).join(', ')}`,
          centerId: a.centerId,
          requestedBy: a.deletedByStaffName || 'Staff Member',
          requestedAt: a.deletionRequestedAt || a.createdAt,
          reason: a.deletionReason || 'Staff deletion request',
          rawItem: a
        });
      }
    });

    return list;
  }, [allOrders, patients, allExpenses, allAppointments]);

  // Request & Approval Methods
  const requestDeleteOrder = (orderId: string, reason?: string) => {
    if (hasPermission('canApproveDeletions')) {
      approveDeleteOrder(orderId);
      return;
    }
    let pendingMod: DiagnosticOrder | null = null;
    setAllOrders(prev => {
      const updated = prev.map(o => {
        if (o.id === orderId || o.invoiceNumber === orderId) {
          pendingMod = {
            ...o,
            isDeleted: true,
            deletionPendingApproval: true,
            deletedByStaffName: currentUser?.name || 'Reception Staff',
            deletionReason: reason || 'Staff deletion request from reception',
            deletionRequestedAt: new Date().toLocaleString(),
            syncedToGoogleSheets: false
          };
          (pendingMod as any).deletedBy = currentUser?.name || 'Reception Staff';
          (pendingMod as any).deletedAt = new Date().toISOString();
          markOrderDirty(pendingMod);
          return pendingMod;
        }
        return o;
      });
      try {
        localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(updated));
      } catch (e) {}
      pushCurrentStateToCloud({ orders: updated });
      return updated;
    });
    const matched = pendingMod || allOrders.find(o => o.id === orderId || o.invoiceNumber === orderId);
    const effectiveOrderId = matched?.id || (orderId.startsWith('ATL-ORD-') ? orderId : `ATL-ORD-${orderId}`);
    const effectiveInvoice = matched?.invoiceNumber || orderId.replace(/^(atl-ord-|atl-bar-)/i, '').trim();
    const reqTask: PendingDeleteTask = {
      key: `ORDER_REQUEST_DELETE:${effectiveOrderId.toLowerCase()}`,
      kind: 'ORDER_REQUEST_DELETE',
      orderId: effectiveOrderId,
      invoiceNumber: effectiveInvoice,
      barcode: matched?.barcode,
      reason: reason || 'Staff deletion request from reception',
      requestedBy: currentUser?.name || 'Reception Staff'
    };
    enqueuePendingDelete(reqTask);
    executePendingDeleteTask(reqTask).catch(() => {});
    logActivity('DELETION_REQUESTED', `Staff requested deletion of Order #${effectiveInvoice || orderId}: ${reason || 'Staff removal from reception'}`, {
      orderId: effectiveOrderId,
      requestedBy: currentUser?.name || 'Reception Staff',
      requestedRole: currentUser?.role || 'RECEPTIONIST'
    });
  };

  const approveDeleteOrder = (orderId: string) => {
    const targetOrder = allOrders.find(o => {
      const oId = String(o.id || '').trim().toLowerCase();
      const oInv = String(o.invoiceNumber || '').trim().toLowerCase();
      const oBar = String(o.barcode || '').trim().toLowerCase();
      const targetLower = String(orderId || '').trim().toLowerCase();
      const cleanTarget = targetLower.replace(/^(atl-ord-|atl-bar-)/i, '').trim();
      return (
        oId === targetLower ||
        oInv === targetLower ||
        oBar === targetLower ||
        (cleanTarget && (oId === cleanTarget || oInv === cleanTarget || oBar === cleanTarget || oId === `atl-ord-${cleanTarget}` || oBar === `atl-bar-${cleanTarget}`))
      );
    });

    const candidates = [orderId, targetOrder?.invoiceNumber, targetOrder?.id, targetOrder?.barcode].filter(Boolean) as string[];
    const idsToBlacklist: string[] = [];
    candidates.forEach(c => {
      const raw = String(c).trim().toLowerCase();
      if (raw) {
        idsToBlacklist.push(raw);
        const clean = raw.replace(/^(atl-ord-|atl-bar-)/i, '').trim();
        if (clean) {
          idsToBlacklist.push(clean);
          idsToBlacklist.push(`atl-ord-${clean}`);
          idsToBlacklist.push(`atl-bar-${clean}`);
        }
      }
    });

    const currentSaved: string[] = (() => {
      try {
        const s = localStorage.getItem(`${STORAGE_PREFIX}DELETED_ORDER_IDS`);
        return s ? JSON.parse(s) : [];
      } catch {
        return [];
      }
    })();

    const newDeletedIds = Array.from(new Set([...currentSaved, ...deletedOrderIds, ...idsToBlacklist]));
    setDeletedOrderIds(newDeletedIds);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}DELETED_ORDER_IDS`, JSON.stringify(newDeletedIds));
    } catch (e) {
      console.warn(e);
    }

    // Clear dirty edits so stale edits never resurrect the order
    idsToBlacklist.forEach(k => {
      dirtyOrderUpdatesRef.current.delete(k);
    });
    savePersistentOrderEdits(dirtyOrderUpdatesRef.current);

    const tombstoneSet = new Set(newDeletedIds.map(x => String(x).trim().toLowerCase()));

    setAllOrders(prev => {
      const updated = prev.filter(o => !isOrderBlacklisted(o.id, o.invoiceNumber, o.barcode, tombstoneSet));
      try {
        localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(updated));
      } catch (e) {
        console.warn(e);
      }
      pushCurrentStateToCloud({ orders: updated });
      return updated;
    });

    const effectiveInvoice = targetOrder?.invoiceNumber || orderId.replace(/^(atl-ord-|atl-bar-)/i, '').trim();
    const effectiveOrderId = targetOrder?.id || (orderId.startsWith('ATL-ORD-') ? orderId : `ATL-ORD-${orderId}`);
    const delTask: PendingDeleteTask = {
      key: `ORDER_DELETE:${effectiveOrderId.toLowerCase()}`,
      kind: 'ORDER_DELETE',
      orderId: effectiveOrderId,
      invoiceNumber: effectiveInvoice,
      centerCode: targetOrder?.centerCode,
      barcode: targetOrder?.barcode
    };
    enqueuePendingDelete(delTask);
    executePendingDeleteTask(delTask).catch(() => {});
    logActivity('DELETION_APPROVED', `Admin permanently deleted Order #${effectiveInvoice || orderId}`);
  };

  const rejectDeleteOrder = (orderId: string) => {
    let restoredOrd: DiagnosticOrder | null = null;
    setAllOrders(prev => {
      const updated = prev.map(o => {
        if (o.id === orderId || o.invoiceNumber === orderId) {
          restoredOrd = {
            ...o,
            isDeleted: false,
            deletionPendingApproval: false,
            deletedByStaffName: undefined,
            deletionReason: undefined,
            deletionRequestedAt: undefined,
            syncedToGoogleSheets: false
          };
          markOrderDirty(restoredOrd);
          return restoredOrd;
        }
        return o;
      });
      try {
        localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
    const matched = restoredOrd || allOrders.find(o => o.id === orderId || o.invoiceNumber === orderId);
    const effectiveOrderId = matched?.id || (orderId.startsWith('ATL-ORD-') ? orderId : `ATL-ORD-${orderId}`);
    const effectiveInvoice = matched?.invoiceNumber || orderId.replace(/^(atl-ord-|atl-bar-)/i, '').trim();
    removePendingDelete(`ORDER_REQUEST_DELETE:${effectiveOrderId.toLowerCase()}`);
    const rejTask: PendingDeleteTask = {
      key: `ORDER_REJECT_DELETE:${effectiveOrderId.toLowerCase()}`,
      kind: 'ORDER_REJECT_DELETE',
      orderId: effectiveOrderId,
      invoiceNumber: effectiveInvoice,
      barcode: matched?.barcode
    };
    enqueuePendingDelete(rejTask);
    executePendingDeleteTask(rejTask).catch(() => {});
    if (matched) {
      syncOrderToGoogleSheets({ ...matched, isDeleted: false, deletionPendingApproval: false, isUpdate: true } as DiagnosticOrder, matched.centerCode || selectedCenter.code).catch(() => {});
    }
    logActivity('DELETION_REJECTED', `Admin rejected deletion and restored Order #${effectiveInvoice || orderId} to active queue`);
  };

  const requestDeletePatient = (patientId: string, reason?: string) => {
    if (hasPermission('canApproveDeletions')) {
      approveDeletePatient(patientId);
      return;
    }
    setPatients(prev => prev.map(p => {
      if (p.id === patientId) {
        return {
          ...p,
          isDeleted: true,
          deletionPendingApproval: true,
          deletedByStaffName: currentUser?.name || 'Reception Staff',
          deletionReason: reason || 'Staff deletion request from reception',
          deletionRequestedAt: new Date().toLocaleString()
        };
      }
      return p;
    }));
    logActivity('DELETION_REQUESTED', `Staff requested deletion of Patient UHID ${patientId}: ${reason || 'Staff deletion request'}`, {
      patientId,
      requestedBy: currentUser?.name || 'Reception Staff'
    });
  };

  const approveDeletePatient = (patientId: string) => {
    const targetPatient = patients.find(p => p.id === patientId || (p as any).uhid === patientId);
    const idsToBlacklist: string[] = [patientId];
    if ((targetPatient as any)?.uhid) idsToBlacklist.push((targetPatient as any).uhid);
    if (targetPatient?.id) idsToBlacklist.push(targetPatient.id);
    if (targetPatient?.phone) idsToBlacklist.push(targetPatient.phone);

    setDeletedPatientIds(prev => {
      const currentSaved: string[] = (() => {
        try {
          const s = localStorage.getItem(`${STORAGE_PREFIX}DELETED_PATIENT_IDS`);
          return s ? JSON.parse(s) : [];
        } catch {
          return [];
        }
      })();
      const newDeleted = Array.from(new Set([...currentSaved, ...prev, ...idsToBlacklist]));
      try {
        localStorage.setItem(`${STORAGE_PREFIX}DELETED_PATIENT_IDS`, JSON.stringify(newDeleted));
      } catch (e) {}
      return newDeleted;
    });

    setPatients(prev => {
      const updated = prev.filter(p => !idsToBlacklist.includes(p.id) && (!(p as any).uhid || !idsToBlacklist.includes((p as any).uhid)));
      try {
        localStorage.setItem(`${STORAGE_PREFIX}PATIENTS`, JSON.stringify(updated));
      } catch (e) {}
      pushCurrentStateToCloud({ patients: updated });
      return updated;
    });

    // Also remove any orders associated with this patient
    setAllOrders(prev => {
      const updated = prev.filter(o => !idsToBlacklist.includes(o.patientId) && (!o.patient?.id || !idsToBlacklist.includes(o.patient.id)) && (!(o.patient as any)?.uhid || !idsToBlacklist.includes((o.patient as any).uhid)));
      try {
        localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });

    // Also remove any appointments associated with this patient
    setAllAppointments(prev => {
      const targetPhone = targetPatient?.phone?.replace(/[^0-9]/g, '').slice(-10);
      const updated = prev.filter(a => {
        if (idsToBlacklist.includes(a.id)) return false;
        if (targetPhone && a.patientPhone && a.patientPhone.replace(/[^0-9]/g, '').slice(-10) === targetPhone) return false;
        return true;
      });
      try {
        localStorage.setItem(`${STORAGE_PREFIX}APPOINTMENTS`, JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });

    const uhidValue = (targetPatient as any)?.uhid || targetPatient?.id || patientId;
    const patDelTask: PendingDeleteTask = {
      key: `PATIENT_DELETE:${String(patientId).trim().toLowerCase()}`,
      kind: 'PATIENT_DELETE',
      patientId,
      uhid: uhidValue,
      phone: targetPatient?.phone,
      name: targetPatient?.name
    };
    enqueuePendingDelete(patDelTask);
    executePendingDeleteTask(patDelTask).catch(() => {});
    triggerDebouncedFullBackupToSheets(500);
    logActivity('DELETION_APPROVED', `Admin approved permanent deletion of Patient UHID ${uhidValue}`);
  };

  const deletePatient = async (patientId: string): Promise<void> => {
    approveDeletePatient(patientId);
  };

  const rejectDeletePatient = (patientId: string) => {
    setPatients(prev => prev.map(p => {
      if (p.id === patientId) {
        return {
          ...p,
          isDeleted: false,
          deletionPendingApproval: false,
          deletedByStaffName: undefined,
          deletionReason: undefined,
          deletionRequestedAt: undefined
        };
      }
      return p;
    }));
    logActivity('DELETION_REJECTED', `Admin rejected deletion and restored Patient UHID ${patientId}`);
  };

  const requestDeleteExpense = (expenseId: string, reason?: string) => {
    if (hasPermission('canApproveDeletions')) {
      approveDeleteExpense(expenseId);
      return;
    }
    setAllExpenses(prev => prev.map(e => {
      if (e.id === expenseId) {
        return {
          ...e,
          isDeleted: true,
          deletionPendingApproval: true,
          deletedByStaffName: currentUser?.name || 'Staff Member',
          deletionReason: reason || 'Staff deletion request',
          deletionRequestedAt: new Date().toLocaleString()
        };
      }
      return e;
    }));
    logActivity('DELETION_REQUESTED', `Staff requested removal of Expense #${expenseId}`);
  };

  const approveDeleteExpense = (expenseId: string) => {
    const targetExpense = allExpenses.find(e => e.id === expenseId || e.receiptNo === expenseId);
    const idsToBlacklist: string[] = [expenseId];
    if (targetExpense?.receiptNo) idsToBlacklist.push(targetExpense.receiptNo);
    if (targetExpense?.id) idsToBlacklist.push(targetExpense.id);

    const newDeleted = Array.from(new Set([...deletedExpenseIds, ...idsToBlacklist]));
    setDeletedExpenseIds(newDeleted);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}DELETED_EXPENSE_IDS`, JSON.stringify(newDeleted));
    } catch (e) {}

    setAllExpenses(prev => {
      const updated = prev.filter(e => !idsToBlacklist.includes(e.id) && (!e.receiptNo || !idsToBlacklist.includes(e.receiptNo)));
      try {
        localStorage.setItem(`${STORAGE_PREFIX}EXPENSES`, JSON.stringify(updated));
      } catch (e) {}
      pushCurrentStateToCloud({ expenses: updated });
      return updated;
    });

    const expDelTask: PendingDeleteTask = {
      key: `EXPENSE_DELETE:${String(expenseId).trim().toLowerCase()}`,
      kind: 'EXPENSE_DELETE',
      expenseId,
      receiptNo: targetExpense?.receiptNo
    };
    enqueuePendingDelete(expDelTask);
    executePendingDeleteTask(expDelTask).catch(() => {});
    triggerDebouncedFullBackupToSheets(500);
    logActivity('DELETION_APPROVED', `Admin approved permanent deletion of Expense #${targetExpense?.receiptNo || expenseId}`);
  };

  const rejectDeleteExpense = (expenseId: string) => {
    setAllExpenses(prev => prev.map(e => {
      if (e.id === expenseId) {
        return {
          ...e,
          isDeleted: false,
          deletionPendingApproval: false,
          deletedByStaffName: undefined,
          deletionReason: undefined,
          deletionRequestedAt: undefined
        };
      }
      return e;
    }));
    logActivity('DELETION_REJECTED', `Admin restored Expense #${expenseId}`);
  };

  // Sync state changes to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_PREFIX}REFERRERS`, JSON.stringify(referrers));
    } catch {}
  }, [referrers]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_PREFIX}PATIENTS`, JSON.stringify(patients));
    } catch {}
  }, [patients]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(allOrders));
  }, [allOrders]);

  useEffect(() => {
    reportsRef.current = reports;
    localStorage.setItem(`${STORAGE_PREFIX}REPORTS`, JSON.stringify(reports));
  }, [reports]);

  useEffect(() => {
    staffRef.current = staff;
    localStorage.setItem(`${STORAGE_PREFIX}STAFF`, JSON.stringify(staff));
  }, [staff]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_PREFIX}EXPENSES`, JSON.stringify(allExpenses));
  }, [allExpenses]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_PREFIX}APPOINTMENTS`, JSON.stringify(allAppointments));
    } catch (e) {
      console.warn(e);
    }
  }, [allAppointments]);

  const normalizeDocNameKey = (name?: string) => {
    const raw = String(name || '')
      .toLowerCase()
      .replace(/^(dr\.?|doctor|mr\.?|mrs\.?|ms\.?)\s*/i, '')
      .replace(/[^a-z0-9]/g, '')
      .replace(/sh/g, 's')
      .trim();
    if (raw === 'galaxyhospital' || raw === 'galaxyhospitalkhajrana') return 'galaxyhospitalkhajrana';
    if (raw.includes('deepak') && (raw.includes('geeta') || raw.includes('gita'))) return 'deepakgitabhawan';
    if (raw.includes('irfan') && (raw.includes('thyro') || raw.includes('cear') || raw.includes('care'))) return 'irfanthyrocare';
    if (raw.includes('loyal') && raw.includes('multi')) return 'loyalmultispeciality';
    if (raw.includes('femida') || raw.includes('fehmida')) return 'femidaaasha';
    return raw;
  };

  const approvedReferrers = useMemo(() => {
    // Matching helper to relate patient order with a doctor or organization partner
    const isOrderMatching = (ord: DiagnosticOrder, r: ReferringDoctor) => {
      const rawDocName = (ord.referringDoctorName || '').trim();
      const rawBenName = (ord.commissionBeneficiaryName || '').trim();
      const isWalkInOrder =
        !ord.referringDoctorId &&
        !ord.commissionBeneficiaryId &&
        (!rawDocName || /walk[\s-]*in|direct|^self$/i.test(rawDocName)) &&
        (!rawBenName || /walk[\s-]*in|direct|^self$/i.test(rawBenName));
      if (isWalkInOrder) return false;

      if (ord.referringDoctorId && ord.referringDoctorId === r.id) return true;
      if (ord.commissionBeneficiaryId && ord.commissionBeneficiaryId === r.id) return true;

      const normRName = normalizeDocNameKey(r.name);
      const normROrg = normalizeDocNameKey(r.organizationName);
      const normRHosp = normalizeDocNameKey(r.hospital);

      const normDoc = normalizeDocNameKey(ord.referringDoctorName);
      const normBen = normalizeDocNameKey(ord.commissionBeneficiaryName);
      const normAff = normalizeDocNameKey((ord as any).doctorAffiliation);

      const isValidToken = (s: string) =>
        s.length >= 3 && !s.includes('walkin') && !s.includes('direct') && s !== 'self' && s !== 'independentpractice';

      // Exact or strong doctor name match
      if (isValidToken(normDoc) && isValidToken(normRName) && (normDoc === normRName || normDoc.includes(normRName) || normRName.includes(normDoc))) {
        return true;
      }

      // Beneficiary name match
      if (isValidToken(normBen) && isValidToken(normRName) && (normBen === normRName || normBen.includes(normRName) || normRName.includes(normBen))) {
        return true;
      }

      // Organization / Beneficiary match: ONLY apply if this doctor record 'r' is actually an organization/hospital partner entity itself!
      // Individual doctors linked to an organization should NOT match orders referred by OTHER doctors in the same organization.
      const isOrgPartnerEntity = r.affiliationType === 'ORGANIZATION' && ((r as any).role === 'Referral Partner' || r.specialty?.toLowerCase().includes('hospital') || r.specialty?.toLowerCase().includes('clinic') || r.specialty?.toLowerCase().includes('partner') || !r.name.toLowerCase().startsWith('dr.'));
      if (isOrgPartnerEntity) {
        if (isValidToken(normROrg) && normROrg !== 'self' && normROrg !== 'atlasself') {
          if ((isValidToken(normDoc) && normDoc === normROrg) ||
              (isValidToken(normBen) && normBen === normROrg) ||
              (isValidToken(normAff) && normAff === normROrg)) {
            return true;
          }
        }
        if (isValidToken(normRHosp) && normRHosp !== 'self' && normRHosp !== 'atlasself') {
          if ((isValidToken(normDoc) && normDoc === normRHosp) ||
              (isValidToken(normBen) && normBen === normRHosp) ||
              (isValidToken(normAff) && normAff === normRHosp)) {
            return true;
          }
        }
      }

      return false;
    };

    const seen = new Set<string>();
    return referrers
      .filter(r => r.status === 'APPROVED')
      .map(r => {
        // If doctor is SELF and organizationName is '0' or empty, use doctor's name
        let cleanOrg = r.organizationName;
        if (r.affiliationType === 'SELF' && (!cleanOrg || cleanOrg === '0' || cleanOrg === 'None')) {
          cleanOrg = r.name;
        }

        // Clean specialty if corrupted by Google Sheet cell shift with PENDING_APPROVAL
        let cleanSpec = r.specialty;
        if (cleanSpec === 'PENDING_APPROVAL' || cleanSpec === 'APPROVED' || cleanSpec === '0') {
          cleanSpec = '';
        }

        const matchedOrders = (allOrders || []).filter(
          o => !o.isDeleted && !o.deletionPendingApproval && isOrderMatching(o, r)
        );
        const calculatedCount = matchedOrders.length > 0 ? matchedOrders.length : (r.totalReferralsCount || 0);
        const calculatedRev = matchedOrders.length > 0
          ? matchedOrders.reduce((sum, o) => sum + Math.max(0, (Number(o.totalAmount) || Number(o.subtotal) || 0) - (Number(o.refundAmount) || 0)), 0)
          : (r.totalRevenueGenerated || 0);
        const effectivePct = getEffectiveCommissionRate(r.commissionPct, 0);
        const calculatedComm = matchedOrders.length > 0
          ? (r.status === 'APPROVED'
              ? Math.round(matchedOrders.reduce((sum, o) => sum + calculateOrderCommission(o, effectivePct), 0))
              : 0)
          : (r.totalCommissionEarned || 0);

        return {
          ...r,
          specialty: cleanSpec,
          organizationName: cleanOrg,
          totalReferralsCount: calculatedCount,
          totalRevenueGenerated: calculatedRev,
          totalCommissionEarned: calculatedComm
        };
      })
      .filter(r => {
        const key = normalizeDocNameKey(r.name) || r.id;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }, [referrers, allOrders]);

  const pendingReferrers = useMemo(() => {
    const approvedNameKeys = new Set(
      approvedReferrers.map(r => normalizeDocNameKey(r.name)).filter(Boolean)
    );
    const seenPending = new Set<string>();
    return referrers
      .filter(r => {
        if (r.status !== 'PENDING_APPROVAL') return false;
        const key = normalizeDocNameKey(r.name);
        // Never show a doctor in Pending Approval if a doctor with the same name is already Approved!
        if (key && approvedNameKeys.has(key)) return false;
        const dedupKey = key || r.id;
        if (seenPending.has(dedupKey)) return false;
        seenPending.add(dedupKey);
        return true;
      })
      .map(r => {
        // Sanitize any cell-shifted or madeup values from Google Sheets
        let cleanSpec = r.specialty;
        if (cleanSpec === 'PENDING_APPROVAL' || cleanSpec === 'APPROVED' || cleanSpec === '0') {
          cleanSpec = '';
        }
        let cleanQual = r.qualification;
        if (cleanQual === 'PENDING_APPROVAL' || cleanQual === 'APPROVED' || cleanQual === '0') {
          cleanQual = '';
        }
        let cleanReg = r.registrationNo;
        if (cleanReg === 'SELF' || cleanReg === 'ORGANIZATION' || cleanReg === 'PENDING_APPROVAL') {
          cleanReg = '';
        }
        let cleanPhone = r.phone;
        if (cleanPhone === r.name || cleanPhone === 'SELF' || cleanPhone === 'ORGANIZATION' || cleanPhone === 'PENDING_APPROVAL') {
          cleanPhone = '';
        }
        return {
          ...r,
          specialty: cleanSpec,
          qualification: cleanQual,
          registrationNo: cleanReg,
          phone: cleanPhone
        };
      });
  }, [referrers, approvedReferrers]);

  const addReferringDoctor = (docData: Omit<ReferringDoctor, 'id' | 'totalReferralsCount' | 'totalRevenueGenerated' | 'totalCommissionEarned' | 'payoutPaid' | 'addedAt'>) => {
    const normIncoming = normalizeDocNameKey(docData.name);
    const existingDoc = normIncoming.length >= 3
      ? referrersRef.current.find(r => normalizeDocNameKey(r.name) === normIncoming)
      : undefined;

    if (existingDoc) {
      const updatedExisting: ReferringDoctor = {
        ...existingDoc,
        qualification: docData.qualification?.trim() || existingDoc.qualification || '',
        registrationNo: docData.registrationNo?.trim() || existingDoc.registrationNo || '',
        specialty: docData.specialty?.trim() || existingDoc.specialty || '',
        hospital: docData.hospital?.trim() || existingDoc.hospital || '',
        phone: docData.phone?.trim() || existingDoc.phone || '',
        email: docData.email?.trim() || existingDoc.email || '',
        organizationName: docData.organizationName?.trim() || existingDoc.organizationName || '',
        status: existingDoc.status === 'APPROVED' ? 'APPROVED' : (docData.status || existingDoc.status)
      };
      markReferrerDirty(updatedExisting);
      setReferrers(prev => {
        const next = prev.map(r => r.id === existingDoc.id ? updatedExisting : r);
        referrersRef.current = next;
        return next;
      });
      syncReferringDoctorToGoogleSheets(updatedExisting).catch(() => {});
      triggerDebouncedFullBackupToSheets(300);
      return existingDoc.id;
    }

    const newId = `ref-${Date.now().toString().slice(-4)}`;
    const isSuperAdmin = currentRole === 'SUPER_ADMIN' || currentUser?.role === 'SUPER_ADMIN';
    const newDoc: ReferringDoctor = {
      ...docData,
      qualification: docData.qualification?.trim() || '',
      registrationNo: docData.registrationNo?.trim() || '',
      commissionPct: Math.min(100, Math.max(0, Number(docData.commissionPct) || 0)),
      id: newId,
      addedAt: new Date().toISOString(),
      totalReferralsCount: 0,
      totalRevenueGenerated: 0,
      totalCommissionEarned: 0,
      payoutPaid: 0,
      affiliationType: docData.affiliationType || 'SELF',
      organizationName: docData.organizationName || '',
      status: docData.status || (isSuperAdmin ? 'APPROVED' : 'PENDING_APPROVAL'),
      approvedAt: (docData.status === 'APPROVED' || isSuperAdmin) ? new Date().toISOString() : undefined
    };
    markReferrerDirty(newDoc);
    setReferrers(prev => {
      const next = deduplicateAndCleanReferrers([newDoc, ...prev]);
      referrersRef.current = next;
      return next;
    });
    pushCurrentStateToCloud({ referrers: [newDoc, ...referrersRef.current] });
    syncReferringDoctorToGoogleSheets(newDoc).catch(() => {});
    triggerDebouncedFullBackupToSheets(300);
    logActivity('DOCTOR_REGISTERED', `Added doctor partner ${newDoc.name} (${newDoc.hospital || newDoc.organizationName || 'Independent'})`, {
      doctorId: newId,
      status: newDoc.status
    });
    return newId;
  };

  const approveReferringDoctor = (id: string, commissionPct?: number, updatedFields?: Partial<ReferringDoctor>) => {
    const hasExplicitPct = commissionPct !== undefined && commissionPct !== null;
    const baseDocs = referrersRef.current;
    const targetDoc = baseDocs.find(d => d.id === id);
    const targetNormName = normalizeDocNameKey(updatedFields?.name || targetDoc?.name);

    const next: ReferringDoctor[] = [];
    let primaryMerged: ReferringDoctor | null = null;

    baseDocs.forEach(doc => {
      const isSameName = targetNormName.length >= 3 && normalizeDocNameKey(doc.name) === targetNormName;
      if (doc.id === id) {
        const finalPct = hasExplicitPct
          ? Math.min(100, Math.max(0, Number(commissionPct) || 0))
          : (updatedFields?.commissionPct ?? doc.commissionPct ?? 0);
        const mergedDoc: ReferringDoctor = {
          ...doc,
          ...(updatedFields || {}),
          status: 'APPROVED',
          commissionPct: finalPct,
          approvedAt: new Date().toISOString()
        };
        primaryMerged = mergedDoc;
        next.push(mergedDoc);
      } else if (isSameName) {
        return;
      } else {
        next.push(doc);
      }
    });

    if (primaryMerged) {
      const approvedToSync: ReferringDoctor = primaryMerged;
      markReferrerDirty(approvedToSync);
      referrersRef.current = next;
      setReferrers(next);
      try {
        localStorage.setItem(`${STORAGE_PREFIX}REFERRERS`, JSON.stringify(next));
      } catch {}
      syncReferringDoctorToGoogleSheets(approvedToSync).catch(() => {});
      logActivity('DOCTOR_APPROVED', `Approved doctor ${approvedToSync.name} into roster`, { doctorId: id });
      pushCurrentStateToCloud({ referrers: next });
      triggerDebouncedFullBackupToSheets(300);
    }
  };

  const updateReferringDoctor = (id: string, updatedFields: Partial<ReferringDoctor>) => {
    let updatedDocToSync: ReferringDoctor | null = null;
    const next = referrersRef.current.map(doc => {
      if (doc.id === id) {
        const mergedDoc: ReferringDoctor = {
          ...doc,
          ...updatedFields
        };
        updatedDocToSync = mergedDoc;
        markReferrerDirty(doc);
        markReferrerDirty(mergedDoc);
        return mergedDoc;
      }
      return doc;
    });

    if (updatedDocToSync) {
      referrersRef.current = next;
      setReferrers(next);
      try {
        localStorage.setItem(`${STORAGE_PREFIX}REFERRERS`, JSON.stringify(next));
      } catch {}
      syncReferringDoctorToGoogleSheets(updatedDocToSync).catch(() => {});
      logActivity('DOCTOR_REGISTERED', `Updated details for doctor ${(updatedDocToSync as ReferringDoctor).name}`, { doctorId: id });
      pushCurrentStateToCloud({ referrers: next });
      triggerDebouncedFullBackupToSheets(300);
    }
  };

  const rejectReferringDoctor = (id: string) => {
    let rejectedDoc: ReferringDoctor | null = null;
    const next = referrersRef.current.map(doc => {
      if (doc.id === id) {
        rejectedDoc = { ...doc, status: 'REJECTED' };
        markReferrerDirty(rejectedDoc);
        return rejectedDoc;
      }
      return doc;
    });
    if (rejectedDoc) {
      referrersRef.current = next;
      setReferrers(next);
      try {
        localStorage.setItem(`${STORAGE_PREFIX}REFERRERS`, JSON.stringify(next));
      } catch {}
      syncReferringDoctorToGoogleSheets(rejectedDoc).catch(() => {});
      logActivity('DOCTOR_APPROVED', `Rejected doctor approval for ${(rejectedDoc as ReferringDoctor).name}`, { doctorId: id });
    }
  };

  const deleteReferringDoctor = (id: string) => {
    const match = referrersRef.current.find(d => d.id === id);
    if (match) clearReferrerDirty(match);
    const idsToBlacklist: string[] = [id];
    if (match?.name) idsToBlacklist.push(match.name);
    if (match?.phone) idsToBlacklist.push(match.phone);

    const newDeleted = Array.from(new Set([...deletedReferrerIds, ...idsToBlacklist]));
    setDeletedReferrerIds(newDeleted);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}DELETED_REFERRER_IDS`, JSON.stringify(newDeleted));
    } catch (e) {}

    const next = referrersRef.current.filter(d => !idsToBlacklist.includes(d.id) && (!match?.name || d.name !== match.name));
    referrersRef.current = next;
    setReferrers(next);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}REFERRERS`, JSON.stringify(next));
    } catch (e) {}
    pushCurrentStateToCloud({ referrers: next });
    logActivity('DELETION_APPROVED', `Deleted referring doctor ${match?.name || id}`, { doctorId: id });

    const docDelTask: PendingDeleteTask = {
      key: `DOCTOR_DELETE:${String(id).trim().toLowerCase()}`,
      kind: 'DOCTOR_DELETE',
      doctorId: id,
      name: match?.name,
      phone: match?.phone
    };
    enqueuePendingDelete(docDelTask);
    executePendingDeleteTask(docDelTask).catch(() => {});
    triggerDebouncedFullBackupToSheets(500);
  };

  const updateDoctorCommission = (id: string, newPct: number) => {
    const safePct = Math.min(100, Math.max(0, Number(newPct) || 0));
    let updatedDoc: ReferringDoctor | null = null;
    const next = referrersRef.current.map(doc => {
      if (doc.id === id) {
        updatedDoc = { ...doc, commissionPct: safePct };
        markReferrerDirty(updatedDoc);
        return updatedDoc;
      }
      return doc;
    });
    if (updatedDoc) {
      referrersRef.current = next;
      setReferrers(next);
      try {
        localStorage.setItem(`${STORAGE_PREFIX}REFERRERS`, JSON.stringify(next));
      } catch {}
      syncReferringDoctorToGoogleSheets(updatedDoc).catch(() => {});
      logActivity('DOCTOR_APPROVED', `Updated commission for ${(updatedDoc as ReferringDoctor).name} to ${safePct}%`, { doctorId: id });
    }
  };

  const recordDoctorPayout = (id: string, amount: number, options?: { mode?: string; notes?: string }) => {
    const cleanAmount = Math.max(0, Math.round(Number(amount) || 0));
    if (cleanAmount <= 0) return;

    const nowIso = new Date().toISOString();
    const payoutMode = (options?.mode || 'Bank Transfer').trim();
    const payoutNotes = options?.notes?.trim() || undefined;
    let updatedDoc: ReferringDoctor | null = null;
    const next = referrersRef.current.map(doc => {
      if (doc.id === id) {
        const entry = {
          id: `pay-${Date.now().toString().slice(-6)}`,
          amount: cleanAmount,
          date: nowIso,
          mode: payoutMode,
          ...(payoutNotes ? { notes: payoutNotes } : {}),
          recordedBy: currentUser?.name || 'Admin'
        };
        updatedDoc = {
          ...doc,
          payoutPaid: (doc.payoutPaid || 0) + cleanAmount,
          payoutHistory: [entry, ...(doc.payoutHistory || [])],
          updatedAt: nowIso
        };
        markReferrerDirty(updatedDoc);
        return updatedDoc;
      }
      return doc;
    });
    if (updatedDoc) {
      referrersRef.current = next;
      setReferrers(next);
      try {
        localStorage.setItem(`${STORAGE_PREFIX}REFERRERS`, JSON.stringify(next));
      } catch {}
      syncReferringDoctorToGoogleSheets(updatedDoc).catch(() => {});
      logActivity('PAYMENT_RECEIVED', `Recorded payout of ₹${cleanAmount.toLocaleString()} to ${(updatedDoc as ReferringDoctor).name}`, { doctorId: id, amount: cleanAmount });
    }
  };

  const getPatientInitials = (name: string): string => {
    const clean = (name || '').replace(/^(dr\.?|mr\.?|mrs\.?|ms\.?|master|shri|smt\.?)\s+/i, '').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    } else if (parts.length === 1 && parts[0].length >= 2) {
      return parts[0].substring(0, 2).toUpperCase();
    } else if (parts.length === 1 && parts[0].length === 1) {
      return (parts[0] + 'X').toUpperCase();
    }
    return 'PT';
  };

  const sendWelcomeDoctorWhatsApp = (doctor: Partial<ReferringDoctor> & { name: string; phone: string }): string => {
    let cleanPhone = (doctor.phone || '').replace(/[^0-9]/g, '');
    if (cleanPhone.length === 10) cleanPhone = `91${cleanPhone}`;
    const msg = encodeURIComponent(
      `*WELCOME TO ATLAS DIAGNOSTICS CENTER PARTNER NETWORK*\n\n` +
      `Dear *${doctor.name}*,\n` +
      `We are pleased to welcome you and ${doctor.organizationName || doctor.hospital || 'your clinical practice'} to the Atlas Diagnostics Center & Medical Imaging Partner Network.\n\n` +
      `• *Doctor Name:* ${doctor.name}\n` +
      `• *Specialty:* ${doctor.specialty || 'Consultant'}\n` +
      `• *Affiliation / Clinic:* ${doctor.organizationName || doctor.hospital || 'Partner Clinic'}\n` +
      `• *Center Hub:* ${selectedCenter.name}\n` +
      `• *Hotline:* ${selectedCenter.phone}\n` +
      `• *Address:* ${selectedCenter.address}\n\n` +
      `You can now refer your patients for high-accuracy 3T MRI, 128-Slice CT, 4D Ultrasound, Digital X-Ray, and Automated Pathology with priority clinical reporting.\n\n` +
      `_Atlas Diagnostics Center - Apex Pathology & Imaging Network_`
    );
    const url = `https://wa.me/${cleanPhone}?text=${msg}`;
    if (doctor.id) {
      setReferrers(prev => prev.map(d => d.id === doctor.id ? { ...d, welcomeSent: true } : d));
    }
    return url;
  };

  const addDoctorToRoster = (doctorData: Omit<DoctorRosterItem, 'id'>): DoctorRosterItem => {
    const id = `DOC-ROS-${Date.now().toString().slice(-4)}`;
    const newDoc: DoctorRosterItem = {
      ...doctorData,
      id,
      centerId: doctorData.centerId || selectedCenter.id,
      centerCode: doctorData.centerCode || selectedCenter.code
    };
    setDoctorRoster(prev => [newDoc, ...prev]);
    pushCurrentStateToCloud({ doctorRoster: [newDoc, ...doctorRoster] });
    syncDoctorRosterToGoogleSheets(newDoc).catch(() => {});
    triggerDebouncedFullBackupToSheets(1000);
    logActivity('DOCTOR_REGISTERED', `Added ${newDoc.name} to Doctor Roster (${newDoc.department} - ${newDoc.shift})`, { doctorId: id });
    return newDoc;
  };

  const updateDoctorRoster = (id: string, updates: Partial<DoctorRosterItem>) => {
    setDoctorRoster(prev => {
      const next = prev.map(d => {
        if (d.id === id) {
          const updated = { ...d, ...updates };
          syncDoctorRosterToGoogleSheets(updated).catch(() => {});
          logActivity('DOCTOR_APPROVED', `Updated duty roster for ${updated.name} (${updated.status})`, { doctorId: id });
          return updated;
        }
        return d;
      });
      pushCurrentStateToCloud({ doctorRoster: next });
      triggerDebouncedFullBackupToSheets(1000);
      return next;
    });
  };

  const deleteDoctorFromRoster = (id: string) => {
    const match = rosterRef.current.find(d => d.id === id);
    const idsToBlacklist: string[] = [id];
    if (match?.name) idsToBlacklist.push(match.name);
    if (match?.phone) idsToBlacklist.push(match.phone);

    const newDeleted = Array.from(new Set([...deletedRosterRef.current, ...idsToBlacklist]));
    setDeletedDoctorRosterIds(newDeleted);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}DELETED_DOCTOR_ROSTER_IDS`, JSON.stringify(newDeleted));
    } catch {}

    const next = rosterRef.current.filter(d => !idsToBlacklist.includes(d.id) && (!match?.name || d.name !== match.name));
    rosterRef.current = next;
    setDoctorRoster(next);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}DOCTOR_ROSTER`, JSON.stringify(next));
    } catch {}
    if (match) {
      logActivity('DELETION_APPROVED', `Removed ${match.name} from Doctor Roster`, { doctorId: id });
    }

    const rosterDelTask: PendingDeleteTask = {
      key: `ROSTER_DELETE:${String(id).trim().toLowerCase()}`,
      kind: 'ROSTER_DELETE',
      doctorId: id,
      name: match?.name,
      phone: match?.phone
    };
    enqueuePendingDelete(rosterDelTask);
    executePendingDeleteTask(rosterDelTask).catch(() => {});
    triggerDebouncedFullBackupToSheets(500);
  };

  const getDoctorWhatsAppUrl = (doctor: DoctorRosterItem, templateType = 'DUTY_REMINDER', customMessage = ''): string => {
    let cleanPhone = (doctor.phone || '').replace(/[^0-9]/g, '');
    if (cleanPhone.length === 10) cleanPhone = `91${cleanPhone}`;
    
    let text = '';
    const centerTitle = selectedCenter.name;
    const centerPhone = selectedCenter.phone;

    switch (templateType) {
      case 'CRITICAL_REPORT':
        text = `*URGENT CLINICAL REVIEW REQUIRED - ATLAS DIAGNOSTICS*\n\n` +
          `Dear *${doctor.name}*,\n\n` +
          `We have a high-priority / critical abnormal investigation pending your immediate expert review & authorization at *${centerTitle}*.\n\n` +
          `• *Specialty:* ${doctor.specialty}\n` +
          `• *Reporting Cabin:* ${doctor.roomNo || 'Digital Workstation'}\n` +
          `• *Center Hub:* ${centerTitle}\n\n` +
          `Please access your Doctor Workstation portal or notify the reception desk immediately.\n\n` +
          `_Atlas Diagnostics Center Urgent Clinical Alert_`;
        break;

      case 'EMERGENCY_PATIENT':
        text = `*EMERGENCY PATIENT ARRIVAL ALERT - ATLAS DIAGNOSTICS*\n\n` +
          `Dear *${doctor.name}*,\n\n` +
          `An emergency patient has arrived requiring urgent ${doctor.department} clinical attention / diagnostic scan at *${centerTitle}*.\n\n` +
          `• *Assigned Consultant:* ${doctor.name}\n` +
          `• *Shift / Status:* ${doctor.shift} (${doctor.status})\n` +
          `• *Reception Helpline:* ${centerPhone}\n\n` +
          `Kindly confirm your availability to attend to this case.\n\n` +
          `_Atlas Diagnostics Center Emergency Response_`;
        break;

      case 'ROSTER_UPDATE':
        text = `*DOCTOR DUTY ROSTER SCHEDULE - ATLAS DIAGNOSTICS*\n\n` +
          `Dear *${doctor.name}*,\n\n` +
          `Here is your updated duty roster schedule at *${centerTitle}*:\n\n` +
          `• *Shift Timing:* ${doctor.shift}\n` +
          `• *Working Days:* ${doctor.workingDays.join(', ')}\n` +
          `• *Department:* ${doctor.department}\n` +
          `• *Room / Suite:* ${doctor.roomNo || 'Consultant Suite'}\n` +
          `• *Current Status:* ${doctor.status}\n\n` +
          `Please inform administration in advance if any shift adjustments are needed.\n\n` +
          `_Atlas Diagnostics Center Administration_`;
        break;

      case 'CUSTOM':
        text = customMessage || `Dear ${doctor.name}, greetings from Atlas Diagnostics Center.`;
        break;

      case 'DUTY_REMINDER':
      default:
        text = `*DUTY ROSTER & SHIFT CHECK - ATLAS DIAGNOSTICS*\n\n` +
          `Dear *${doctor.name}*,\n\n` +
          `This is a gentle reminder regarding your duty schedule at *${centerTitle}*:\n\n` +
          `• *Duty Shift:* ${doctor.shift}\n` +
          `• *Department:* ${doctor.department}\n` +
          `• *Designation:* ${doctor.specialty}\n` +
          `• *Room:* ${doctor.roomNo || 'Doctor Cabin'}\n` +
          `• *Duty Status:* ${doctor.status}\n\n` +
          `Please confirm your availability. For any assistance, reach the administrative desk at ${centerPhone}.\n\n` +
          `_Atlas Diagnostics Center Medical Operations_`;
        break;
    }

    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
  };

  const registerPatient = (patientData: Omit<Patient, 'id' | 'registeredAt'>): Patient => {
    let cleanName = (patientData.name || '').trim();
    let title = patientData.title || '';
    let firstName = patientData.firstName ? patientData.firstName.trim() : '';
    let lastName = patientData.lastName ? patientData.lastName.trim() : '';

    if (firstName) {
      cleanName = `${title ? title + ' ' : ''}${firstName}${lastName ? ' ' + lastName : ''}`.trim();
    } else if (cleanName) {
      const parsed = parsePatientNameParts(cleanName);
      if (!title) title = parsed.title;
      if (!firstName) firstName = parsed.firstName;
      if (!lastName) lastName = parsed.lastName;
    }

    const initials = getPatientInitials(cleanName);
    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const dateStr = `${yy}${mm}${dd}`;

    let allKnownPatientsList = [...patients];
    try {
      const savedPat = localStorage.getItem(`${STORAGE_PREFIX}PATIENTS`);
      if (savedPat) {
        const parsed = JSON.parse(savedPat);
        if (Array.isArray(parsed)) {
          parsed.forEach((sp: Patient) => {
            if (!allKnownPatientsList.some(p => p.id === sp.id)) {
              allKnownPatientsList.push(sp);
            }
          });
        }
      }
    } catch {}

    const todayPatients = allKnownPatientsList.filter(p => (p.id || '').includes(dateStr));
    let nextPatSeq = todayPatients.length + 1;
    todayPatients.forEach(p => {
      const match = p.id.match(/\d{4}$/);
      if (match) {
        const seq = parseInt(match[0], 10);
        if (!isNaN(seq) && seq >= nextPatSeq) {
          nextPatSeq = seq + 1;
        }
      }
    });
    const uhid = `${initials}${dateStr}${String(nextPatSeq).padStart(4, '0')}`;

    const newPatient: Patient = {
      ...patientData,
      name: cleanName,
      title: title || (patientData.gender === 'Female' ? 'Mrs.' : 'Mr.'),
      firstName,
      lastName,
      id: uhid,
      registeredAt: new Date().toISOString(),
      registeredCenterId: selectedCenter.id,
      syncedToGoogleSheets: false
    };
    setPatients(prev => [newPatient, ...prev]);
    pushCurrentStateToCloud({ patients: [newPatient, ...patients] });
    syncPatientToGoogleSheets(newPatient).then(res => {
      if (res.success) {
        setPatients(prev => prev.map(p => p.id === newPatient.id ? { ...p, syncedToGoogleSheets: true } : p));
      }
    }).catch(() => {});
    triggerDebouncedFullBackupToSheets(1000);
    logActivity('PATIENT_REGISTERED', `Registered new patient: ${newPatient.name} (UHID: ${uhid})`, { uhid });
    return newPatient;
  };

  const updatePatient = (id: string, updates: Partial<Patient>) => {
    setPatients(prev => {
      const next = prev.map(p => {
        if (p.id !== id) return p;
        const isSuperAdmin = currentUser?.role === 'SUPER_ADMIN';
        const canChangeDoctor = isSuperAdmin || !p.referringDoctorName;
        const merged = {
          ...p,
          ...updates,
          referringDoctorId: canChangeDoctor ? (updates.referringDoctorId !== undefined ? updates.referringDoctorId : p.referringDoctorId) : p.referringDoctorId,
          referringDoctorName: canChangeDoctor ? (updates.referringDoctorName !== undefined ? updates.referringDoctorName : p.referringDoctorName) : p.referringDoctorName,
          commissionBeneficiaryId: canChangeDoctor ? (updates.commissionBeneficiaryId !== undefined ? updates.commissionBeneficiaryId : p.commissionBeneficiaryId) : p.commissionBeneficiaryId,
          commissionBeneficiaryName: canChangeDoctor ? (updates.commissionBeneficiaryName !== undefined ? updates.commissionBeneficiaryName : p.commissionBeneficiaryName) : p.commissionBeneficiaryName,
        };
        const title = (merged.title || '').trim();
        const first = (merged.firstName || '').trim();
        const last = (merged.lastName || '').trim();
        if (first) {
          merged.name = [title, first, last].filter(Boolean).join(' ').trim();
        } else if (merged.name) {
          const parsed = parsePatientNameParts(merged.name);
          if (!merged.title) merged.title = parsed.title;
          if (!merged.firstName) merged.firstName = parsed.firstName;
          if (!merged.lastName) merged.lastName = parsed.lastName;
        }
        return merged;
      });
      const target = next.find(p => p.id === id);
      if (target) syncPatientToGoogleSheets(target).catch(() => {});
      return next;
    });
  };

  const sendWelcomePatientWhatsApp = (patient: Patient): string => {
    let cleanPhone = (patient.phone || '').replace(/[^0-9]/g, '');
    if (cleanPhone.length === 10) cleanPhone = `91${cleanPhone}`;
    const msg = encodeURIComponent(
      `*WELCOME TO ATLAS DIAGNOSTICS CENTER*\n\n` +
      `Dear *${patient.name}*,\n` +
      `Welcome to Atlas Diagnostics Center. Your permanent Patient UHID has been registered successfully:\n\n` +
      `• *Patient Name:* ${patient.name}\n` +
      `• *Permanent UHID:* ${patient.id}\n` +
      `• *Registered Mobile:* ${patient.phone}\n` +
      `• *Center Hub:* ${selectedCenter.name}\n` +
      `• *Hotline:* ${selectedCenter.phone}\n` +
      `• *Address:* ${selectedCenter.address}\n\n` +
      `You can use this UHID (${patient.id}) for all future diagnostic investigations, doctor consultations, and instant online report downloads.\n\n` +
      `_Thank you for choosing Atlas Diagnostics Center._`
    );
    const url = `https://wa.me/${cleanPhone}?text=${msg}`;
    setPatients(prev => prev.map(p => p.id === patient.id ? { ...p, welcomeSent: true } : p));
    return url;
  };

  const sendWelcomeStaffWhatsApp = (staffMember: StaffEmployee): string => {
    let cleanPhone = (staffMember.phone || '').replace(/[^0-9]/g, '');
    if (cleanPhone.length === 10) cleanPhone = `91${cleanPhone}`;
    const empCenter = centers.find(c => c.id === staffMember.assignedCenterId) || selectedCenter;
    const msg = encodeURIComponent(
      `*WELCOME TO ATLAS DIAGNOSTICS CENTER TEAM*\n\n` +
      `Dear *${staffMember.name}*,\n` +
      `Your workstation credentials for Atlas Diagnostics Center have been created successfully:\n\n` +
      `• *Staff ID:* ${staffMember.id}\n` +
      `• *Designation / Role:* ${staffMember.role}\n` +
      `• *Assigned Center:* ${empCenter.name} (${empCenter.code})\n` +
      `• *Shift Timing:* ${staffMember.shift}\n\n` +
      `*Workstation Login Credentials:*\n` +
      `• *Username:* ${staffMember.username || staffMember.name.toLowerCase().replace(/\s+/g, '')}\n` +
      `• *Password:* ${staffMember.password || 'Atlas@123'}\n\n` +
      `Please login and keep your credentials confidential.\n\n` +
      `_Atlas Diagnostics Center Administration_`
    );
    return `https://wa.me/${cleanPhone}?text=${msg}`;
  };

  const addAppointment = (aptData: Omit<PatientAppointment, 'id' | 'createdAt'>): PatientAppointment => {
    const newApt: PatientAppointment = {
      ...aptData,
      id: `ATL-APT-2026-${Math.floor(100 + Math.random() * 900)}`,
      createdAt: new Date().toISOString(),
      centerId: aptData.centerId || selectedCenter.id,
      syncedToGoogleSheets: false
    };
    setAllAppointments(prev => [newApt, ...prev]);
    pushCurrentStateToCloud({ appointments: [newApt, ...allAppointments] });
    syncAppointmentToGoogleSheets(newApt).then(res => {
      if (res.success) {
        setAllAppointments(prev => prev.map(a => a.id === newApt.id ? { ...a, syncedToGoogleSheets: true } : a));
      }
    }).catch(() => {});
    triggerDebouncedFullBackupToSheets(1000);
    logActivity('APPOINTMENT_SCHEDULED', `Scheduled appointment for ${newApt.patientName} (${newApt.appointmentDate} at ${newApt.appointmentTime})`);
    return newApt;
  };

  const updateAppointment = (id: string, updates: Partial<PatientAppointment>) => {
    const oldApt = appointmentsRef.current.find(a => a.id === id);
    if (!oldApt) return;
    const updatedApt: PatientAppointment = {
      ...oldApt,
      ...updates,
      id: oldApt.id,
      createdAt: oldApt.createdAt,
      updatedAt: new Date().toISOString()
    };
    const next = appointmentsRef.current.map(a => (a.id === id ? updatedApt : a));
    appointmentsRef.current = next;
    setAllAppointments(next);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}APPOINTMENTS`, JSON.stringify(next));
    } catch (e) {
      console.warn(e);
    }
    syncAppointmentToGoogleSheets(updatedApt).catch(() => {});
    triggerDebouncedFullBackupToSheets(1000);

    const actorName = currentStaff?.name || currentUser?.name || 'Staff User';
    const actorRole = currentStaff?.role || currentUser?.role || 'RECEPTIONIST';
    const changes: string[] = [];
    if (updates.patientName && updates.patientName !== oldApt.patientName) changes.push(`Name: ${updates.patientName}`);
    if (updates.patientPhone && updates.patientPhone !== oldApt.patientPhone) changes.push(`Phone: ${updates.patientPhone}`);
    if (updates.appointmentDate && updates.appointmentDate !== oldApt.appointmentDate) changes.push(`Date: ${updates.appointmentDate}`);
    if (updates.appointmentTime && updates.appointmentTime !== oldApt.appointmentTime) changes.push(`Time: ${updates.appointmentTime}`);
    if (updates.status && updates.status !== oldApt.status) changes.push(`Status: ${updates.status}`);
    if (updates.testsRequested) changes.push(`Tests: ${updates.testsRequested.join(', ')}`);
    if (updates.referringDoctorName && updates.referringDoctorName !== oldApt.referringDoctorName) changes.push(`Dr: ${updates.referringDoctorName}`);

    const changeDesc = changes.length > 0 ? changes.join('; ') : 'Details modified';
    logActivity(
      'APPOINTMENT_UPDATED',
      `Updated appointment #${id} for ${updatedApt.patientName} by ${actorName} (${actorRole}): ${changeDesc}`,
      { appointmentId: id, actor: actorName, role: actorRole, changes }
    );
  };

  const updateAppointmentStatus = (id: string, status: AppointmentStatus, notes?: string) => {
    const target = appointmentsRef.current.find(a => a.id === id);
    if (!target) return;
    const mod: PatientAppointment = {
      ...target,
      status,
      isMissed: status === 'MISSED',
      notes: notes !== undefined ? notes : target.notes,
      updatedAt: new Date().toISOString()
    };
    const next = appointmentsRef.current.map(a => (a.id === id ? mod : a));
    appointmentsRef.current = next;
    setAllAppointments(next);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}APPOINTMENTS`, JSON.stringify(next));
    } catch {}
    syncAppointmentToGoogleSheets(mod).catch(() => {});
    triggerDebouncedFullBackupToSheets(1000);
    logActivity('APPOINTMENT_UPDATED', `Updated appointment #${id} status to ${status}`);
  };

  const requestDeleteAppointment = (appointmentId: string, reason?: string) => {
    if (hasPermission('canApproveDeletions')) {
      approveDeleteAppointment(appointmentId);
      return;
    }
    setAllAppointments(prev => {
      const updated = prev.map(a => {
        if (a.id === appointmentId) {
          return {
            ...a,
            isDeleted: true,
            deletionPendingApproval: true,
            deletedByStaffName: currentUser?.name || 'Reception Staff',
            deletionReason: reason || 'Staff deletion request from reception',
            deletionRequestedAt: new Date().toLocaleString()
          };
        }
        return a;
      });
      try {
        localStorage.setItem(`${STORAGE_PREFIX}APPOINTMENTS`, JSON.stringify(updated));
      } catch (e) {}
      pushCurrentStateToCloud({ appointments: updated });
      return updated;
    });
    logActivity('DELETION_REQUESTED', `Staff requested deletion of Appointment #${appointmentId}: ${reason || 'Staff removal from reception'}`, {
      appointmentId,
      requestedBy: currentUser?.name || 'Reception Staff',
      requestedRole: currentUser?.role || 'RECEPTIONIST'
    });
  };

  const approveDeleteAppointment = (appointmentId: string) => {
    const targetApt = allAppointments.find(a => a.id === appointmentId);
    const newDeleted = Array.from(new Set([...deletedAppointmentIds, appointmentId]));
    setDeletedAppointmentIds(newDeleted);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}DELETED_APPOINTMENT_IDS`, JSON.stringify(newDeleted));
    } catch (e) {}

    setAllAppointments(prev => {
      const next = prev.filter(a => a.id !== appointmentId);
      try {
        localStorage.setItem(`${STORAGE_PREFIX}APPOINTMENTS`, JSON.stringify(next));
      } catch (e) {}
      pushCurrentStateToCloud({ appointments: next });
      return next;
    });

    const aptDelTask: PendingDeleteTask = {
      key: `APPOINTMENT_DELETE:${String(appointmentId).trim().toLowerCase()}`,
      kind: 'APPOINTMENT_DELETE',
      appointmentId,
      patientPhone: targetApt?.patientPhone,
      patientName: targetApt?.patientName
    };
    enqueuePendingDelete(aptDelTask);
    executePendingDeleteTask(aptDelTask).catch(() => {});
    triggerDebouncedFullBackupToSheets(500);
    logActivity('DELETION_APPROVED', `Admin approved permanent deletion of Appointment #${appointmentId} (${targetApt?.patientName || 'Patient'})`);
  };

  const rejectDeleteAppointment = (appointmentId: string) => {
    setAllAppointments(prev => prev.map(a => {
      if (a.id === appointmentId) {
        return {
          ...a,
          isDeleted: false,
          deletionPendingApproval: false,
          deletedByStaffName: undefined,
          deletionReason: undefined,
          deletionRequestedAt: undefined
        };
      }
      return a;
    }));
    logActivity('DELETION_REJECTED', `Admin restored Appointment #${appointmentId}`);
  };

  const deleteAppointment = (id: string) => {
    if (hasPermission('canApproveDeletions')) {
      approveDeleteAppointment(id);
    } else {
      requestDeleteAppointment(id, 'Staff requested appointment removal');
    }
  };

  const createOrder = ({
    patientId,
    patient: directPatient,
    testIds,
    referringDoctorId,
    referringDoctorName,
    commissionBeneficiaryId,
    commissionBeneficiaryName,
    newDoctorDetails,
    discountPct,
    discountReason,
    paidAmount,
    paymentMode,
    splitPaymentDetails,
    appointmentDate,
    appointmentTime,
    notes,
    patientStatusRemark,
    hasMissedAppointment,
    missedAppointmentNotes,
    pcpndtDetails
  }: {
    patientId: string;
    patient?: Patient;
    testIds: string[];
    referringDoctorId?: string;
    referringDoctorName?: string;
    commissionBeneficiaryId?: string;
    commissionBeneficiaryName?: string;
    newDoctorDetails?: {
      name: string;
      specialty: string;
      qualification?: string;
      registrationNo?: string;
      hospital: string;
      phone: string;
      email: string;
      affiliationType?: 'SELF' | 'ORGANIZATION';
      organizationName?: string;
    };
    discountPct: number;
    discountReason?: string;
    paidAmount: number;
    paymentMode: PaymentMode;
    splitPaymentDetails?: {
      cashAmount: number;
      onlineAmount: number;
      onlineMode?: 'UPI / QR' | 'Card' | 'Bank Transfer';
    };
    appointmentDate?: string;
    appointmentTime?: string;
    notes?: string;
    patientStatusRemark?: string;
    hasMissedAppointment?: boolean;
    missedAppointmentNotes?: string;
    pcpndtDetails?: {
      indication?: string;
      lmpDate?: string;
      gravidaPara?: string;
      declarationSigned?: boolean;
      formFRef?: string;
    };
  }): DiagnosticOrder => {
    let patient = directPatient || patients.find(p => p.id === patientId);
    if (!patient && patientId) {
      try {
        const saved = localStorage.getItem(`${STORAGE_PREFIX}PATIENTS`);
        if (saved) {
          const parsed = JSON.parse(saved);
          patient = parsed.find((p: Patient) => p.id === patientId);
        }
      } catch (e) {
        console.warn(e);
      }
    }
    const resolvedPatient: Patient = patient || {
      id: patientId,
      name: 'Patient',
      age: 30,
      gender: 'Male',
      phone: '',
      email: '',
      address: '',
      registeredAt: new Date().toISOString(),
      registeredCenterId: selectedCenter.id
    };

    let finalDoctorId = referringDoctorId;
    let finalDoctorName = referringDoctorName || '';

    if (newDoctorDetails && newDoctorDetails.name.trim()) {
      const cleanPhone = (newDoctorDetails.phone || '').replace(/\D/g, '');
      const cleanReg = (newDoctorDetails.registrationNo || '').trim().toLowerCase();
      const rawName = newDoctorDetails.name.trim().toLowerCase().replace(/^(dr\.?|doctor)\s+/i, '').replace(/[^\w\s]/g, '').trim();

      const existingDoc = referrers.find(r => {
        if (cleanPhone && cleanPhone.length >= 8 && r.phone && r.phone.replace(/\D/g, '') === cleanPhone) return true;
        if (cleanReg && r.registrationNo && r.registrationNo.trim().toLowerCase() === cleanReg) return true;
        if (rawName.length >= 3 && r.name) {
          const rName = r.name.toLowerCase().replace(/^(dr\.?|doctor)\s+/i, '').replace(/[^\w\s]/g, '').trim();
          if (rName === rawName) return true;
        }
        return false;
      });

      if (existingDoc) {
        finalDoctorId = existingDoc.id;
        finalDoctorName = existingDoc.name;
      } else {
        const createdId = addReferringDoctor({
          name: newDoctorDetails.name,
          specialty: newDoctorDetails.specialty || '',
          qualification: newDoctorDetails.qualification || '',
          registrationNo: newDoctorDetails.registrationNo || '',
          hospital: newDoctorDetails.hospital || '',
          phone: newDoctorDetails.phone || '',
          email: newDoctorDetails.email || '',
          commissionPct: 0,
          affiliationType: newDoctorDetails.affiliationType || 'SELF',
          organizationName: newDoctorDetails.organizationName || '',
          status: 'PENDING_APPROVAL',
          addedByRole: 'RECEPTIONIST'
        });
        finalDoctorId = createdId;
        finalDoctorName = newDoctorDetails.name;
      }
    } else if (finalDoctorId) {
      const doc = referrers.find(r => r.id === finalDoctorId);
      if (doc) {
        if (!finalDoctorName) finalDoctorName = doc.name;
      }
    }

    // Determine Doctor Affiliation (e.g. Clinic, Hospital, or Organization)
    const matchingDoc = referrers.find(r => (finalDoctorId && r.id === finalDoctorId) || (finalDoctorName && r.name.toLowerCase() === finalDoctorName.toLowerCase()));
    const finalDoctorAffiliation = (newDoctorDetails && (newDoctorDetails.organizationName || newDoctorDetails.hospital)) ||
      matchingDoc?.organizationName || matchingDoc?.hospital || '';

    // Determine Commission Beneficiary (the partner credited with the referral)
    const effectiveBeneficiaryId = commissionBeneficiaryId || finalDoctorId;
    let finalBeneficiaryName = commissionBeneficiaryName || '';
    if (!finalBeneficiaryName) {
      if (commissionBeneficiaryId && commissionBeneficiaryId !== finalDoctorId) {
        const bDoc = referrers.find(r => r.id === commissionBeneficiaryId);
        if (bDoc) finalBeneficiaryName = bDoc.organizationName || bDoc.name || '';
      } else if (matchingDoc && matchingDoc.organizationName) {
        finalBeneficiaryName = matchingDoc.organizationName;
      } else {
        finalBeneficiaryName = finalDoctorName || 'Direct / Walk-in';
      }
    }

    const selectedTests = tests.filter(t => testIds.includes(t.id));
    if (selectedTests.length === 0) {
      throw new Error('Cannot create bill without at least one selected investigation.');
    }
    const subtotal = selectedTests.reduce((acc, t) => acc + t.price, 0);
    const safeDiscountPct = Math.min(100, Math.max(0, Number(discountPct) || 0));
    const discountAmount = Math.round(subtotal * (safeDiscountPct / 100));
    const totalAmount = Math.max(0, subtotal - discountAmount);
    const numericPaid = Math.min(totalAmount, Math.max(0, Math.round(Number(paidAmount) || 0)));
    const dueAmount = Math.max(0, totalAmount - numericPaid);
    const paymentStatus = dueAmount === 0 ? 'PAID' : numericPaid > 0 ? 'PARTIAL' : 'DUE';

    // Back-date support: Use selected appointmentDate if provided, otherwise default to today
    const rawTargetDate = appointmentDate ? (normalizeToYYYYMMDD(appointmentDate) || getLocalYYYYMMDD()) : getLocalYYYYMMDD();
    let orderDateObj = new Date();
    if (rawTargetDate) {
      const [pY, pM, pD] = rawTargetDate.split('-');
      const yNum = parseInt(pY, 10);
      const mNum = parseInt(pM, 10) - 1;
      const dNum = parseInt(pD, 10);
      if (!isNaN(yNum) && !isNaN(mNum) && !isNaN(dNum)) {
        orderDateObj = new Date();
        orderDateObj.setFullYear(yNum, mNum, dNum);
      }
    }

    const yy = String(orderDateObj.getFullYear()).slice(-2);
    const mm = String(orderDateObj.getMonth() + 1).padStart(2, '0');
    const dd = String(orderDateObj.getDate()).padStart(2, '0');
    const datePrefix = `ATLS${yy}${mm}${dd}.`;

    // 1. Gather all known orders across memory and localStorage
    let allOrdersSources: DiagnosticOrder[] = [...allOrders];
    try {
      const savedOrders = localStorage.getItem(`${STORAGE_PREFIX}ORDERS`);
      if (savedOrders) {
        const parsed = JSON.parse(savedOrders);
        if (Array.isArray(parsed)) {
          parsed.forEach((po: DiagnosticOrder) => {
            if (!allOrdersSources.some(o => o.id === po.id || o.invoiceNumber === po.invoiceNumber)) {
              allOrdersSources.push(po);
            }
          });
        }
      }
    } catch {}

    // 2. Read persistent monotonic counter for target date
    let persistentSeq = 0;
    try {
      const savedCounter = localStorage.getItem(`${STORAGE_PREFIX}LAST_INV_SEQ_${datePrefix}`);
      if (savedCounter) {
        persistentSeq = parseInt(savedCounter, 10) || 0;
      }
    } catch {}

    let nextInvSeq = Math.max(1, persistentSeq + 1);
    allOrdersSources.forEach(o => {
      if (o.invoiceNumber) {
        let rawNum = o.invoiceNumber;
        if (rawNum.startsWith(datePrefix)) {
          const seqPart = rawNum.slice(datePrefix.length);
          const seq = parseInt(seqPart, 10);
          if (!isNaN(seq) && seq >= nextInvSeq) {
            nextInvSeq = seq + 1;
          }
        } else if (rawNum.startsWith(`${yy}${mm}${dd}`)) {
          const seqPart = rawNum.slice(`${yy}${mm}${dd}`.length);
          const seq = parseInt(seqPart, 10);
          if (!isNaN(seq) && seq >= nextInvSeq) {
            nextInvSeq = seq + 1;
          }
        }
      }
    });

    // 3. Ensure candidate invoice is not taken by any order in memory, storage, or deleted tombstones
    const liveDelOrders = getLiveDeletedOrderIds();
    let candidateInvoice = `${datePrefix}${String(nextInvSeq).padStart(5, '0')}`;
    while (
      allOrdersSources.some(o => (o.invoiceNumber || '').trim().toLowerCase() === candidateInvoice.toLowerCase()) ||
      liveDelOrders.has(candidateInvoice.toLowerCase()) ||
      liveDelOrders.has(`atl-ord-${candidateInvoice}`.toLowerCase())
    ) {
      nextInvSeq++;
      candidateInvoice = `${datePrefix}${String(nextInvSeq).padStart(5, '0')}`;
    }

    // 4. Save updated monotonic sequence
    try {
      localStorage.setItem(`${STORAGE_PREFIX}LAST_INV_SEQ_${datePrefix}`, String(nextInvSeq));
    } catch {}

    const invoiceNumber = candidateInvoice;
    const orderId = `ATL-ORD-${invoiceNumber}`;
    const barcode = `ATL-BAR-${invoiceNumber}`;

    // Ensure this newly generated active invoice is removed from any deletion blacklist or tombstones
    try {
      const savedDel = localStorage.getItem(`${STORAGE_PREFIX}DELETED_ORDER_IDS`);
      if (savedDel) {
        const arr: string[] = JSON.parse(savedDel);
        const filtered = arr.filter(x => {
          const l = String(x).toLowerCase().trim();
          return l !== candidateInvoice.toLowerCase() && l !== orderId.toLowerCase();
        });
        localStorage.setItem(`${STORAGE_PREFIX}DELETED_ORDER_IDS`, JSON.stringify(filtered));
        setDeletedOrderIds(filtered);
      }
    } catch {}

    let creatorName = 'Tashmiya';
    let creatorId = 'emp-tashmiya';
    if (currentUser) {
      creatorId = currentUser.staffId || currentUser.id || 'emp-tashmiya';
      if (currentUser.role === 'SUPER_ADMIN') {
        creatorName = currentUser.name ? `${currentUser.name} (Super Admin)` : 'Super Admin';
      } else if (currentUser.role === 'CENTER_MANAGER') {
        creatorName = currentUser.name ? `${currentUser.name} (Center Manager)` : 'Center Manager';
      } else {
        creatorName = currentUser.name || 'Tashmiya';
      }
    } else {
      const rec = staff.find(s => s.role === 'Receptionist');
      if (rec && rec.name) {
        creatorId = rec.id;
        creatorName = rec.name;
      }
    }

    const newOrder: DiagnosticOrder = {
      id: orderId,
      invoiceNumber,
      patientId,
      patient: resolvedPatient,
      referringDoctorId: finalDoctorId,
      referringDoctorName: finalDoctorName || 'Direct / Walk-in',
      doctorAffiliation: finalDoctorAffiliation || undefined,
      commissionBeneficiaryId: effectiveBeneficiaryId,
      commissionBeneficiaryName: finalBeneficiaryName,
      centerId: selectedCenter.id,
      centerCode: selectedCenter.code,
      tests: selectedTests,
      subtotal,
      discountPct: safeDiscountPct,
      discountAmount,
      discountReason: discountAmount > 0 ? (discountReason || 'Authorized front-desk concession') : undefined,
      gstAmount: 0,
      totalAmount,
      paidAmount: numericPaid,
      dueAmount,
      paymentMode,
      splitPaymentDetails,
      paymentStatus,
      barcode,
      status: 'ORDER_PLACED', // Initial status before sample is collected
      createdAt: buildSafeISOFromLocalDateAndTime(rawTargetDate, appointmentTime),
      entryCreatedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      appointmentDate: rawTargetDate,
      appointmentTime: appointmentTime || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      sampleCollected: false,
      createdByStaffId: creatorId,
      createdByStaffName: creatorName,
      whatsappSent: false,
      smsSent: false,
      notes,
      patientStatusRemark,
      hasMissedAppointment: !!hasMissedAppointment,
      missedAppointmentNotes,
      pcpndtDetails,
      syncedToGoogleSheets: false
    };

    markOrderDirty(newOrder);

    const newAct = logActivity('ORDER_CREATED', `Generated Bill #${newOrder.invoiceNumber} for ${resolvedPatient.name} (₹${totalAmount}) [Billed By: ${newOrder.createdByStaffName}] [Ref: ${newOrder.referringDoctorName}] [Beneficiary: ${newOrder.commissionBeneficiaryName}]`, {
      orderId,
      invoiceNumber: newOrder.invoiceNumber,
      totalAmount,
      billedBy: newOrder.createdByStaffName,
      referringDoctor: newOrder.referringDoctorName,
      commissionBeneficiary: newOrder.commissionBeneficiaryName
    });

    const nextOrders = sortOrdersChronologicallyDescending([newOrder, ...allOrders]);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(nextOrders));
    } catch (e) {
      console.warn(e);
    }
    setAllOrders(nextOrders);
    setPatients(prev => {
      const updatedPatient: Patient = {
        ...resolvedPatient,
        referringDoctorId: finalDoctorId || resolvedPatient.referringDoctorId,
        referringDoctorName: finalDoctorName || resolvedPatient.referringDoctorName,
        commissionBeneficiaryId: effectiveBeneficiaryId || resolvedPatient.commissionBeneficiaryId,
        commissionBeneficiaryName: finalBeneficiaryName || resolvedPatient.commissionBeneficiaryName
      };
      if (prev.some(p => p.id === resolvedPatient.id)) {
        return prev.map(p => p.id === resolvedPatient.id ? { ...p, ...updatedPatient } : p);
      }
      return [updatedPatient, ...prev];
    });

    // Live Sync to Google Sheets (handles multi-device invoice collision reassignment if returned)
    syncOrderToGoogleSheets(newOrder, selectedCenter.code).then(res => {
      if (res.success) {
        const assignedInv = res.data?.assignedInvoiceNumber;
        const assignedId = res.data?.assignedOrderId;
        const assignedBar = res.data?.assignedBarcode;
        const invChanged = assignedInv && assignedInv !== newOrder.invoiceNumber;
        const verifiedByCloud = res.verified === true;

        if (verifiedByCloud || invChanged) {
          setAllOrders(prev => {
            const updated = prev.map(o => {
              if (o.id !== newOrder.id) return o;
              const resolvedOrd: DiagnosticOrder = invChanged
                ? {
                    ...o,
                    invoiceNumber: assignedInv,
                    id: assignedId || `ATL-ORD-${assignedInv}`,
                    barcode: assignedBar || `ATL-BAR-${assignedInv}`,
                    syncedToGoogleSheets: verifiedByCloud
                  }
                : { ...o, syncedToGoogleSheets: verifiedByCloud };
              if (invChanged) {
                dirtyOrderUpdatesRef.current.delete(String(o.id).toLowerCase());
                dirtyOrderUpdatesRef.current.delete(String(o.invoiceNumber).toLowerCase());
                markOrderDirty(resolvedOrd);
              }
              return resolvedOrd;
            });
            try {
              localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(updated));
            } catch {}
            return updated;
          });
        }

        if (invChanged && assignedId) {
          setReports(prev =>
            prev.map(r => {
              if (r.orderId === newOrder.id) {
                const updatedRep = { ...r, orderId: assignedId };
                scheduleReportCloudSync(updatedRep);
                return updatedRep;
              }
              return r;
            })
          );
        }
      }
    });
    triggerDebouncedFullBackupToSheets(1000);

    // Update Referrer totals - Commission goes specifically to the person who referred the patient to the center
    if (effectiveBeneficiaryId) {
      setReferrers(prev => prev.map(doc => {
        if (doc.id === effectiveBeneficiaryId) {
          const commEarned = doc.status === 'APPROVED' ? (totalAmount * (doc.commissionPct / 100)) : 0;
          return {
            ...doc,
            totalReferralsCount: doc.totalReferralsCount + 1,
            totalRevenueGenerated: doc.totalRevenueGenerated + totalAmount,
            totalCommissionEarned: doc.totalCommissionEarned + commEarned
          };
        }
        return doc;
      }));
    }

    return newOrder;
  };

  const processOrderRefund = (orderId: string, refundAmount: number, refundReason: string, refundMode: PaymentMode) => {
    if (!hasPermission('canProcessRefunds')) return;
    const numAmount = Math.max(0, Math.round(Number(refundAmount) || 0));
    if (!numAmount || !refundReason.trim()) return;

    let updatedRefundOrder: DiagnosticOrder | undefined;
    let appliedRefund = 0;
    const next = ordersRef.current.map(ord => {
      if (ord.id === orderId || ord.invoiceNumber === orderId) {
        const existingRefund = ord.refundAmount || 0;
        const refundableLeft = Math.max(0, ord.paidAmount - existingRefund);
        if (refundableLeft <= 0) return ord;
        appliedRefund = Math.min(numAmount, refundableLeft);
        const totalRefund = existingRefund + appliedRefund;
        const isFull = totalRefund >= ord.paidAmount;
        const newDue = isFull ? 0 : Math.min(ord.dueAmount, Math.max(0, ord.totalAmount - ord.paidAmount));
        const newPayStatus = isFull ? 'REFUNDED' : (newDue > 0 ? 'PARTIAL' : 'PAID');

        const updated: DiagnosticOrder = {
          ...ord,
          dueAmount: newDue,
          paymentStatus: newPayStatus,
          status: (isFull && ord.status === 'ORDER_PLACED') ? 'CANCELLED' : ord.status,
          refundAmount: totalRefund,
          refundReason: refundReason.trim(),
          refundMode: refundMode || 'Cash',
          refundedAt: new Date().toISOString(),
          refundedByStaffName: currentUser?.name || 'Authorized Staff',
          isRefunded: true,
          refundStatus: isFull ? 'FULL_REFUND' : 'PARTIAL_REFUND',
          syncedToGoogleSheets: false,
          updatedAt: new Date().toISOString()
        };
        markOrderDirty(updated);
        updatedRefundOrder = updated;
        return updated;
      }
      return ord;
    });

    if (updatedRefundOrder && appliedRefund > 0) {
      ordersRef.current = next;
      setAllOrders(next);
      try {
        localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(next));
      } catch {}
      logActivity(
        'ORDER_REFUNDED',
        `Processed ${updatedRefundOrder.refundStatus === 'FULL_REFUND' ? 'full' : 'partial'} refund of ₹${appliedRefund} for Order #${updatedRefundOrder.invoiceNumber} (${updatedRefundOrder.patient.name}). Reason: ${refundReason.trim()} [Mode: ${refundMode}]`,
        { orderId, refundAmount: appliedRefund, refundReason, refundMode, refundedBy: currentUser?.name }
      );
      syncOrderToGoogleSheets(updatedRefundOrder, updatedRefundOrder.centerCode || selectedCenter.code, true).then(res => {
        if (res.success && res.verified === true) {
          setAllOrders(prev => {
            const mapped = prev.map(o => (o.id === updatedRefundOrder?.id ? { ...o, syncedToGoogleSheets: true } : o));
            try { localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(mapped)); } catch {}
            return mapped;
          });
        }
      });
      triggerDebouncedFullBackupToSheets(1000);
    }
  };

  const markSampleCollected = (orderId: string, staffName?: string) => {
    const collector = staffName || currentUser?.name || 'Lab Phlebotomist';
    const now = new Date().toISOString();
    let updatedOrder: DiagnosticOrder | undefined;
    const next = ordersRef.current.map(ord => {
      if (ord.id === orderId || ord.invoiceNumber === orderId) {
        updatedOrder = {
          ...ord,
          status: 'SAMPLE_COLLECTED' as OrderStatus,
          sampleCollected: true,
          sampleCollectedAt: now,
          sampleCollectedBy: collector,
          sampleRejectedReason: undefined,
          syncedToGoogleSheets: false,
          updatedAt: now
        };
        markOrderDirty(updatedOrder);
        return updatedOrder;
      }
      return ord;
    });
    if (!updatedOrder) return;

    const sortedNext = sortOrdersChronologicallyDescending(next);
    ordersRef.current = sortedNext;
    setAllOrders(sortedNext);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(sortedNext));
    } catch {}
    logActivity('SAMPLE_COLLECTED', `Sample collected for Order #${updatedOrder.invoiceNumber} by ${collector}`, { orderId: updatedOrder.id, collector });
    syncOrderToGoogleSheets(updatedOrder, updatedOrder.centerCode || selectedCenter.code, true).then(res => {
      if (res.success && res.verified === true) {
        setAllOrders(prev => {
          const syncedNext = prev.map(o => (o.id === updatedOrder?.id ? { ...o, syncedToGoogleSheets: true } : o));
          try {
            localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(syncedNext));
          } catch {}
          return syncedNext;
        });
      }
    });
    triggerDebouncedFullBackupToSheets(1000);
  };

  const rejectSample = (orderId: string, reason: string, staffName?: string) => {
    const cleanReason = String(reason || '').trim();
    if (!cleanReason) return;
    const collector = staffName || currentUser?.name || 'Lab Technician';
    const now = new Date().toISOString();
    let updatedOrder: DiagnosticOrder | undefined;
    const next = ordersRef.current.map(ord => {
      if (ord.id === orderId || ord.invoiceNumber === orderId) {
        updatedOrder = {
          ...ord,
          status: 'SAMPLE_REJECTED' as OrderStatus,
          sampleCollected: false,
          sampleRejectedAt: now,
          sampleRejectedBy: collector,
          sampleRejectedReason: cleanReason,
          syncedToGoogleSheets: false,
          updatedAt: now
        };
        markOrderDirty(updatedOrder);
        return updatedOrder;
      }
      return ord;
    });
    if (!updatedOrder) return;

    const sortedNext = sortOrdersChronologicallyDescending(next);
    ordersRef.current = sortedNext;
    setAllOrders(sortedNext);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(sortedNext));
    } catch {}
    logActivity('SAMPLE_REJECTED', `Sample rejected for Order #${updatedOrder.invoiceNumber} by ${collector}: ${cleanReason}`, { orderId: updatedOrder.id, reason: cleanReason });
    syncOrderToGoogleSheets(updatedOrder, updatedOrder.centerCode || selectedCenter.code, true).then(res => {
      if (res.success && res.verified === true) {
        setAllOrders(prev => {
          const syncedNext = prev.map(o => (o.id === updatedOrder?.id ? { ...o, syncedToGoogleSheets: true } : o));
          try { localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(syncedNext)); } catch {}
          return syncedNext;
        });
      }
    });
    triggerDebouncedFullBackupToSheets(1000);
  };

  const updateOrder = (orderId: string, updates: Partial<DiagnosticOrder>) => {
    let updatedOrderRecord: DiagnosticOrder | undefined;
    const isSuperAdmin = currentRole === 'SUPER_ADMIN' || currentUser?.role === 'SUPER_ADMIN';
    const next = ordersRef.current.map(ord => {
      if (ord.id === orderId || ord.invoiceNumber === orderId) {
        const subtotal = updates.tests
          ? updates.tests.reduce((acc, t) => acc + (Number(t.price) || 0), 0)
          : (updates.subtotal !== undefined ? updates.subtotal : ord.subtotal);

        const discountPct = updates.discountPct !== undefined ? updates.discountPct : ord.discountPct;
        const discountAmount = updates.discountAmount !== undefined
          ? Math.round(updates.discountAmount)
          : Math.round(subtotal * (discountPct / 100));

        const totalAmount = updates.totalAmount !== undefined
          ? Math.round(updates.totalAmount)
          : Math.max(0, subtotal - discountAmount);

        const rawPaid = updates.paidAmount !== undefined ? updates.paidAmount : ord.paidAmount;
        const paidAmount = Math.round(Number(rawPaid) || 0);
        const dueAmount = Math.max(0, totalAmount - paidAmount);
        const paymentStatus = dueAmount === 0 ? 'PAID' : paidAmount > 0 ? 'PARTIAL' : 'DUE';

        const canEditDoctor = isSuperAdmin || !ord.referringDoctorName;

        const finalReferringDoctorId = canEditDoctor
          ? (updates.referringDoctorId !== undefined ? updates.referringDoctorId : ord.referringDoctorId)
          : ord.referringDoctorId;
        const finalReferringDoctorName = canEditDoctor
          ? (updates.referringDoctorName !== undefined ? updates.referringDoctorName : ord.referringDoctorName)
          : ord.referringDoctorName;
        const finalCommissionBeneficiaryId = canEditDoctor
          ? (updates.commissionBeneficiaryId !== undefined ? updates.commissionBeneficiaryId : ord.commissionBeneficiaryId)
          : ord.commissionBeneficiaryId;
        const finalCommissionBeneficiaryName = canEditDoctor
          ? (updates.commissionBeneficiaryName !== undefined ? updates.commissionBeneficiaryName : ord.commissionBeneficiaryName)
          : ord.commissionBeneficiaryName;

        const resolvedPatient: Patient = updates.patient
          ? {
              ...ord.patient,
              ...updates.patient,
              referringDoctorId: canEditDoctor ? (updates.patient.referringDoctorId ?? ord.patient?.referringDoctorId) : ord.patient?.referringDoctorId,
              referringDoctorName: canEditDoctor ? (updates.patient.referringDoctorName ?? ord.patient?.referringDoctorName) : ord.patient?.referringDoctorName,
              commissionBeneficiaryId: canEditDoctor ? (updates.patient.commissionBeneficiaryId ?? ord.patient?.commissionBeneficiaryId) : ord.patient?.commissionBeneficiaryId,
              commissionBeneficiaryName: canEditDoctor ? (updates.patient.commissionBeneficiaryName ?? ord.patient?.commissionBeneficiaryName) : ord.patient?.commissionBeneficiaryName,
            }
          : ord.patient;

        const effectiveApptDate = updates.appointmentDate
          ? (normalizeToYYYYMMDD(updates.appointmentDate) || updates.appointmentDate)
          : (updates.createdAt ? normalizeToYYYYMMDD(updates.createdAt) : (ord.appointmentDate || normalizeToYYYYMMDD(ord.createdAt)));

        const targetCreatedAt = updates.createdAt
          ? parseDateToISO(updates.createdAt)
          : (updates.appointmentDate
              ? buildSafeISOFromLocalDateAndTime(effectiveApptDate, updates.appointmentTime || ord.appointmentTime, ord.createdAt)
              : ord.createdAt);

        updatedOrderRecord = {
          ...ord,
          ...updates,
          createdAt: targetCreatedAt,
          appointmentDate: effectiveApptDate || ord.appointmentDate,
          referringDoctorId: finalReferringDoctorId,
          referringDoctorName: finalReferringDoctorName,
          commissionBeneficiaryId: finalCommissionBeneficiaryId,
          commissionBeneficiaryName: finalCommissionBeneficiaryName,
          patient: resolvedPatient,
          subtotal,
          discountPct,
          discountAmount,
          totalAmount,
          paidAmount,
          dueAmount,
          paymentStatus,
          paymentMode: updates.paymentMode || ord.paymentMode || 'Cash',
          syncedToGoogleSheets: false
        };
        (updatedOrderRecord as any).updatedAt = new Date().toISOString();
        markOrderDirty(updatedOrderRecord);
        return updatedOrderRecord;
      }
      return ord;
    });

    if (updatedOrderRecord) {
      const sortedNext = sortOrdersChronologicallyDescending(next);
      ordersRef.current = sortedNext;
      setAllOrders(sortedNext);
      try {
        localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(sortedNext));
      } catch (e) {
        console.warn(e);
      }
      pushCurrentStateToCloud({ orders: sortedNext });

      logActivity(
        'ORDER_MODIFIED',
        `Admin edited Bill #${updatedOrderRecord.invoiceNumber} for ${updatedOrderRecord.patient.name} (Total: ₹${updatedOrderRecord.totalAmount}, Doctor: ${updatedOrderRecord.referringDoctorName || 'Walk-in'}, Beneficiary: ${updatedOrderRecord.commissionBeneficiaryName || 'Walk-in'}, Tests: ${updatedOrderRecord.tests.map(t => t.name).join(', ')})`,
        { orderId, invoiceNumber: updatedOrderRecord.invoiceNumber, updates }
      );
      syncOrderToGoogleSheets(updatedOrderRecord, updatedOrderRecord.centerCode || selectedCenter.code, true).then(res => {
        if (res.success && res.verified === true) {
          setAllOrders(prev => {
            const syncedNext = prev.map(o => (o.id === updatedOrderRecord?.id ? { ...o, syncedToGoogleSheets: true } : o));
            try {
              localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(syncedNext));
            } catch (e) {}
            return syncedNext;
          });
        }
      });
      triggerDebouncedFullBackupToSheets(1000);

      // If patient details changed, update patient record in patients state and sync to Patients_Master
      if (updates.patient && updatedOrderRecord.patientId) {
        setPatients(prev => prev.map(p => {
          if (p.id === updatedOrderRecord?.patientId) {
            const nextPat = { ...p, ...updates.patient, syncedToGoogleSheets: false };
            syncPatientToGoogleSheets(nextPat).catch(() => {});
            return nextPat;
          }
          return p;
        }));
      }
    }
  };

  const [orderBeingEdited, setOrderBeingEdited] = useState<DiagnosticOrder | null>(null);

  const startEditingOrder = React.useCallback((ord: DiagnosticOrder) => {
    setOrderBeingEdited(ord);
  }, []);

  const cancelEditingOrder = React.useCallback(() => {
    setOrderBeingEdited(null);
  }, []);

  const updateOrderStatus = (orderId: string, newStatus: OrderStatus) => {
    const now = new Date().toISOString();
    let updatedOrder: DiagnosticOrder | undefined;
    const next = ordersRef.current.map(ord => {
      if (ord.id === orderId || ord.invoiceNumber === orderId) {
        const mod: DiagnosticOrder = {
          ...ord,
          status: newStatus,
          reportReadyAt: (newStatus === 'VERIFIED' || newStatus === 'DISPATCHED') ? (ord.reportReadyAt || now) : ord.reportReadyAt,
          dispatchedAt: newStatus === 'DISPATCHED' ? now : ord.dispatchedAt,
          syncedToGoogleSheets: false,
          updatedAt: now
        };
        markOrderDirty(mod);
        updatedOrder = mod;
        return mod;
      }
      return ord;
    });
    if (!updatedOrder) return;

    const sortedNext = sortOrdersChronologicallyDescending(next);
    ordersRef.current = sortedNext;
    setAllOrders(sortedNext);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(sortedNext));
    } catch {}

    syncOrderToGoogleSheets(updatedOrder, updatedOrder.centerCode || selectedCenter.code, true).then(res => {
      if (res.success && res.verified === true) {
        setAllOrders(prev => {
          const syncedNext = prev.map(o => (o.id === updatedOrder?.id ? { ...o, syncedToGoogleSheets: true } : o));
          try {
            localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(syncedNext));
          } catch {}
          return syncedNext;
        });
      }
    });
    triggerDebouncedFullBackupToSheets(1000);
  };

  const markPaymentReceived = (orderId: string, additionalAmount: number, paymentMode: PaymentMode) => {
    const rawAdd = Math.max(0, Math.round(Number(additionalAmount) || 0));
    if (rawAdd <= 0) return;

    const now = new Date().toISOString();
    let updatedOrder: DiagnosticOrder | undefined;
    let appliedAdd = 0;

    const next = ordersRef.current.map(ord => {
      if (ord.id === orderId || ord.invoiceNumber === orderId) {
        const remainingDue = Math.max(0, ord.dueAmount);
        appliedAdd = remainingDue > 0 ? Math.min(rawAdd, remainingDue) : rawAdd;
        const newPaid = Math.min(ord.totalAmount, ord.paidAmount + appliedAdd);
        const newDue = Math.max(0, ord.totalAmount - newPaid);

        // Preserve prior payment channel split instead of overwriting Cash <-> Online history
        const priorSplit = getOrderPaymentSplit(ord);
        const addCash = paymentMode === 'Cash' ? appliedAdd : 0;
        const addOnline = paymentMode !== 'Cash' ? appliedAdd : 0;
        const nextCash = priorSplit.cash + addCash;
        const nextOnline = priorSplit.online + addOnline;
        const resolvedMode: PaymentMode =
          nextCash > 0 && nextOnline > 0 ? 'Split Payment' : paymentMode;
        const onlineChannel: 'UPI / QR' | 'Card' | 'Bank Transfer' =
          paymentMode === 'Credit / Debit Card'
            ? 'Card'
            : (ord.splitPaymentDetails?.onlineMode || (ord.paymentMode === 'Credit / Debit Card' ? 'Card' : 'UPI / QR'));

        updatedOrder = {
          ...ord,
          paidAmount: newPaid,
          dueAmount: newDue,
          paymentMode: resolvedMode,
          splitPaymentDetails:
            nextCash > 0 || nextOnline > 0
              ? {
                  cashAmount: nextCash,
                  onlineAmount: nextOnline,
                  onlineMode: onlineChannel
                }
              : ord.splitPaymentDetails,
          paymentStatus: newDue === 0 ? 'PAID' : 'PARTIAL',
          syncedToGoogleSheets: false,
          updatedAt: now
        };
        markOrderDirty(updatedOrder);
        return updatedOrder;
      }
      return ord;
    });
    if (!updatedOrder) return;

    const sortedNext = sortOrdersChronologicallyDescending(next);
    ordersRef.current = sortedNext;
    setAllOrders(sortedNext);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(sortedNext));
    } catch {}

    logActivity('PAYMENT_RECEIVED', `Received ₹${appliedAdd} payment (${paymentMode}) for Bill #${updatedOrder.invoiceNumber}`, { orderId: updatedOrder.id, additionalAmount: appliedAdd, paymentMode });

    syncOrderToGoogleSheets(updatedOrder, updatedOrder.centerCode || selectedCenter.code, true).then(res => {
      if (res.success && res.verified === true) {
        setAllOrders(prev => {
          const syncedNext = prev.map(o => (o.id === updatedOrder?.id ? { ...o, syncedToGoogleSheets: true } : o));
          try {
            localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(syncedNext));
          } catch {}
          return syncedNext;
        });
      }
    });
    triggerDebouncedFullBackupToSheets(1000);
  };

  const getReportsByOrderId = (orderId: string): DiagnosticReport[] => {
    const cleanId = String(orderId || '').trim().toLowerCase();
    if (!cleanId) return [];
    const cleanNoPrefix = cleanId.replace(/^(atl-ord-|atl-bar-)/i, '');
    return reports.filter(r => {
      const rOrd = String(r.orderId || '').trim().toLowerCase();
      return rOrd === cleanId || (cleanNoPrefix && rOrd.replace(/^(atl-ord-|atl-bar-)/i, '') === cleanNoPrefix);
    });
  };

  const getReportByOrderId = (orderId: string, testId?: string): DiagnosticReport | undefined => {
    const matching = getReportsByOrderId(orderId);
    if (matching.length === 0) return undefined;
    if (testId) {
      const targetTest = String(testId).trim().toLowerCase();
      const exact = matching.find(r => String(r.testId || '').trim().toLowerCase() === targetTest);
      if (exact) return exact;
    }
    return matching.find(r => r.status === 'AUTHORIZED') || matching[0];
  };

  const saveReportDraft = (reportData: Partial<DiagnosticReport> & { orderId: string; testId: string }): DiagnosticReport => {
    const currentReports = reportsRef.current;
    const existingIndex = currentReports.findIndex(r => r.orderId === reportData.orderId && r.testId === reportData.testId);
    const existing = existingIndex >= 0 ? currentReports[existingIndex] : undefined;

    // Protect already-authorized clinical reports from accidental silent overwrite/downgrade
    if (existing?.status === 'AUTHORIZED' && reportData.status !== 'AUTHORIZED') {
      return existing;
    }

    const order = ordersRef.current.find(o => o.id === reportData.orderId);
    const orderTest = order?.tests.find(t => t.id === reportData.testId);
    const test = tests.find(t => t.id === reportData.testId);
    const resolvedTestName =
      orderTest?.name ||
      (reportData.testName && reportData.testName !== 'Diagnostic Investigation' ? reportData.testName : '') ||
      test?.name ||
      order?.tests[0]?.name ||
      'Diagnostic Investigation';

    const allowAuthorize = reportData.status === 'AUTHORIZED' && hasPermission('canAuthorizeReports');
    const cleanFindings = sanitizeClinicalHtml(reportData.findingsHtml || '<p>Report details in progress...</p>');
    const nowIso = new Date().toISOString();

    const fullReport: DiagnosticReport = {
      ...(existing || {}),
      id: existing ? existing.id : `REP-${Date.now().toString().slice(-6)}`,
      orderId: reportData.orderId,
      testId: reportData.testId,
      testName: resolvedTestName,
      patientId: order?.patientId || existing?.patientId || 'ATL-P-000',
      patientName: order?.patient?.name || existing?.patientName || 'Patient',
      patientAge: order?.patient?.age ?? existing?.patientAge ?? 0,
      patientGender: order?.patient?.gender || existing?.patientGender || 'Male',
      category: orderTest?.category || test?.category || existing?.category || 'Radiology',
      findingsHtml: cleanFindings,
      impression: reportData.impression ?? existing?.impression ?? '',
      recommendations: reportData.recommendations ?? existing?.recommendations ?? '',
      doctorName: reportData.doctorName || existing?.doctorName || 'Consultant Pathologist / Radiologist',
      doctorSpecialty: reportData.doctorSpecialty || existing?.doctorSpecialty || 'Consultant Radiologist / Pathologist',
      doctorRegistrationNo: reportData.doctorRegistrationNo || existing?.doctorRegistrationNo || 'DMC / 48291',
      doctorSignatureUrl: reportData.doctorSignatureUrl ?? existing?.doctorSignatureUrl,
      doctorSealUrl: reportData.doctorSealUrl ?? existing?.doctorSealUrl,
      status: allowAuthorize ? 'AUTHORIZED' : 'DRAFT',
      authorizedAt: allowAuthorize ? (existing?.authorizedAt || nowIso) : undefined,
      authorizedByRole: allowAuthorize ? currentRole : existing?.authorizedByRole,
      attachments: reportData.attachments ?? existing?.attachments ?? [],
      analyzerGenerated: reportData.analyzerGenerated ?? existing?.analyzerGenerated ?? false,
      structuredResults: reportData.structuredResults ?? existing?.structuredResults,
      fontSize: reportData.fontSize ?? existing?.fontSize,
      lineHeight: reportData.lineHeight ?? existing?.lineHeight,
      updatedAt: nowIso
    };

    const nextReports = existingIndex >= 0
      ? currentReports.map((r, idx) => (idx === existingIndex ? fullReport : r))
      : [fullReport, ...currentReports];
    reportsRef.current = nextReports;
    setReports(nextReports);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}REPORTS`, JSON.stringify(nextReports));
    } catch {}
    scheduleReportCloudSync(fullReport);

    if (order && order.status === 'ORDER_PLACED') {
      updateOrderStatus(order.id, 'REPORT_DRAFTED');
    } else if (order && order.status === 'SAMPLE_COLLECTED' && fullReport.status === 'DRAFT') {
      updateOrderStatus(order.id, 'REPORT_DRAFTED');
    }

    // Throttle REPORT_DRAFTED activity logs per report (max once every 2 minutes) to prevent auto-save log spam
    const nowMs = Date.now();
    const recentDraftLog = activities.find(
      a =>
        a.actionType === 'REPORT_DRAFTED' &&
        a.metadata?.reportId === fullReport.id &&
        nowMs - (new Date(a.timestamp).getTime() || 0) < 120000
    );
    if (!recentDraftLog) {
      logActivity('REPORT_DRAFTED', `Saved clinical report draft for ${fullReport.patientName} (${fullReport.testName})`, {
        orderId: reportData.orderId,
        reportId: fullReport.id
      });
    }

    return fullReport;
  };

  const authorizeReport = (
    reportId: string,
    doctorDetails: { name: string; specialty: string; regNo: string; signatureUrl?: string; sealUrl?: string }
  ): { success: boolean; error?: string } => {
    if (!hasPermission('canAuthorizeReports')) {
      return {
        success: false,
        error: 'Final report sign-off requires Consultant Doctor or Super Admin authorization privilege.'
      };
    }

    const existing = reportsRef.current.find(rep => rep.id === reportId);
    if (!existing) {
      return { success: false, error: 'Report record not found. Save draft before authorizing.' };
    }

    const authorizedTimestamp = new Date().toISOString();
    const updatedReport: DiagnosticReport = {
      ...existing,
      findingsHtml: sanitizeClinicalHtml(existing.findingsHtml),
      status: 'AUTHORIZED',
      authorizedAt: authorizedTimestamp,
      authorizedByRole: currentRole,
      doctorName: doctorDetails.name,
      doctorSpecialty: doctorDetails.specialty,
      doctorRegistrationNo: doctorDetails.regNo,
      doctorSignatureUrl: doctorDetails.signatureUrl || existing.doctorSignatureUrl,
      doctorSealUrl: doctorDetails.sealUrl || existing.doctorSealUrl,
      updatedAt: authorizedTimestamp
    };

    const nextReports = reportsRef.current.map(rep => (rep.id === reportId ? updatedReport : rep));
    reportsRef.current = nextReports;
    setReports(nextReports);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}REPORTS`, JSON.stringify(nextReports));
    } catch {}
    scheduleReportCloudSync(updatedReport);

    if (updatedReport.orderId) {
      const parentOrder = ordersRef.current.find(o => o.id === updatedReport.orderId);
      const orderTests = parentOrder?.tests || [];
      const allTestsAuthorized =
        orderTests.length <= 1 ||
        orderTests.every(t =>
          nextReports.some(r => r.orderId === updatedReport.orderId && r.testId === t.id && r.status === 'AUTHORIZED')
        );
      updateOrderStatus(updatedReport.orderId, allTestsAuthorized ? 'VERIFIED' : 'REPORT_DRAFTED');
    }

    logActivity('REPORT_AUTHORIZED', `Authorized & signed report #${reportId} by ${doctorDetails.name}`, {
      reportId,
      doctorName: doctorDetails.name
    });
    return { success: true };
  };

  const amendReport = (
    reportId: string,
    payload: { findingsHtml?: string; impression?: string; recommendations?: string; reason: string }
  ): { success: boolean; error?: string; report?: DiagnosticReport } => {
    if (!hasPermission('canAuthorizeReports')) {
      return { success: false, error: 'Only Consultant Doctors or Super Admin may issue report addendums.' };
    }
    const cleanReason = String(payload.reason || '').trim();
    if (cleanReason.length < 3) {
      return { success: false, error: 'A clinical amendment reason is required for the audit trail.' };
    }

    const existing = reportsRef.current.find(r => r.id === reportId);
    if (!existing) {
      return { success: false, error: 'Report not found.' };
    }

    const nowIso = new Date().toISOString();
    const amendmentEntry: ReportAmendmentEntry = {
      amendedAt: nowIso,
      amendedBy: currentUser?.name || existing.doctorName || 'Authorized Signatory',
      amendedByRole: currentUser?.designation || currentRole,
      reason: cleanReason,
      previousImpression: existing.impression
    };

    const addendumNote = `<div style="margin-top:12px;padding:8px 10px;border-left:3px solid #d97706;background:#fffbeb;font-size:12px;"><strong>ADDENDUM (${new Date(nowIso).toLocaleString('en-IN')} by ${amendmentEntry.amendedBy}):</strong> ${cleanReason}</div>`;
    const nextFindings = sanitizeClinicalHtml(
      payload.findingsHtml !== undefined ? payload.findingsHtml : `${existing.findingsHtml}${addendumNote}`
    );

    const amendedReport: DiagnosticReport = {
      ...existing,
      findingsHtml: nextFindings,
      impression: payload.impression !== undefined ? payload.impression : existing.impression,
      recommendations: payload.recommendations !== undefined ? payload.recommendations : existing.recommendations,
      status: 'AUTHORIZED',
      isAmended: true,
      amendments: [...(existing.amendments || []), amendmentEntry],
      updatedAt: nowIso
    };

    const nextReports = reportsRef.current.map(r => (r.id === reportId ? amendedReport : r));
    reportsRef.current = nextReports;
    setReports(nextReports);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}REPORTS`, JSON.stringify(nextReports));
    } catch {}
    scheduleReportCloudSync(amendedReport);

    logActivity('REPORT_AMENDED', `Issued clinical addendum for report #${reportId} (${existing.testName}): ${cleanReason}`, {
      reportId,
      reason: cleanReason
    });
    return { success: true, report: amendedReport };
  };

  const dispatchReportViaWhatsApp = (orderId: string, patientPhone: string, testId?: string): string => {
    const order = allOrders.find(o => o.id === orderId);
    const rep = getReportByOrderId(orderId, testId);
    const cleanPhone = patientPhone.replace(/[^0-9]/g, '');
    let phoneWithCountry = cleanPhone;
    if (cleanPhone.length === 10) {
      phoneWithCountry = `91${cleanPhone}`;
    } else if (cleanPhone.length === 11 && cleanPhone.startsWith('0')) {
      phoneWithCountry = `91${cleanPhone.slice(1)}`;
    }

    const resolvedTestTitle =
      (rep?.testName && rep.testName !== 'Diagnostic Investigation' ? rep.testName : '') ||
      (order?.tests.map(t => t.name).join(', ') || 'Diagnostic Report');

    const centerInfo = centers.find(c => c.id === order?.centerId) || selectedCenter;
    const clinicPhone = centerInfo?.phone || '91112-46208, 91112-46308';

    const message = encodeURIComponent(
      `*ATLAS DIAGNOSTICS CENTRE*\n\n` +
      `Dear *${order?.patient.name || 'Patient'}*,\n` +
      `Your diagnostic report for *${resolvedTestTitle}* is *Ready & Authorized*.\n\n` +
      `• *UHID:* ${order?.patientId || rep?.patientId || ''}\n` +
      `• *Bill / Sample ID:* ${order?.barcode || order?.invoiceNumber || ''}\n` +
      `• *Report Status:* Official Signed PDF Attached (with Letterhead)\n\n` +
      `For any query, please call: ${clinicPhone}.\n` +
      `_Thank you for choosing Atlas Diagnostics Centre._`
    );

    const whatsappUrl = `https://wa.me/${phoneWithCountry}?text=${message}`;

    const now = new Date().toISOString();
    let updatedDispatchedOrder: DiagnosticOrder | undefined;
    const nextOrders = ordersRef.current.map(ord => {
      if (ord.id === orderId) {
        const nextOrd: DiagnosticOrder = {
          ...ord,
          whatsappSent: true,
          dispatchedAt: now,
          status: ord.status === 'VERIFIED' || (ord.tests.length <= 1 && rep?.status === 'AUTHORIZED') ? 'DISPATCHED' : ord.status,
          syncedToGoogleSheets: false,
          updatedAt: now
        };
        markOrderDirty(nextOrd);
        updatedDispatchedOrder = nextOrd;
        return nextOrd;
      }
      return ord;
    });
    if (updatedDispatchedOrder) {
      ordersRef.current = nextOrders;
      setAllOrders(nextOrders);
      try { localStorage.setItem(`${STORAGE_PREFIX}ORDERS`, JSON.stringify(nextOrders)); } catch {}
      syncOrderToGoogleSheets(updatedDispatchedOrder, updatedDispatchedOrder.centerCode || selectedCenter.code, true).catch(() => {});
    }

    logActivity('REPORT_DISPATCHED', `Dispatched report for Order #${orderId} (${order?.patient.name}) via WhatsApp to ${phoneWithCountry}`, {
      orderId,
      phone: phoneWithCountry
    });
    return whatsappUrl;
  };

  const dispatchReportViaEmail = (orderId: string) => {
    const order = allOrders.find(o => o.id === orderId);
    setAllOrders(prev => prev.map(ord => (ord.id === orderId ? { ...ord, smsSent: true, status: 'DISPATCHED' } : ord)));
    logActivity('REPORT_DISPATCHED', `Dispatched report for Order #${orderId} (${order?.patient.name}) via Email`, { orderId });
  };

  const addStaff = (employeeData: Omit<StaffEmployee, 'id'>) => {
    const newEmp: StaffEmployee = {
      ...employeeData,
      id: `emp-${Date.now().toString().slice(-4)}`,
      password: ''
    };
    const nextStaff = [newEmp, ...staffRef.current];
    staffRef.current = nextStaff;
    setStaff(nextStaff);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}STAFF`, JSON.stringify(stripPasswordsFromStaffList(nextStaff)));
    } catch {}
    syncStaffToGoogleSheets({ ...employeeData, id: newEmp.id }).catch(() => {});
    triggerDebouncedFullBackupToSheets(1000);
    logActivity('STAFF_ADDED', `Registered employee: ${newEmp.name} (${newEmp.role}) with username: ${newEmp.username || 'auto'}`, {
      staffId: newEmp.id,
      role: newEmp.role
    });
  };

  const deleteStaff = (id: string) => {
    const match = staffRef.current.find(s => s.id === id);
    const idsToBlacklist: string[] = [id];
    if (match?.username) idsToBlacklist.push(match.username);
    if (match?.phone) idsToBlacklist.push(match.phone);

    const newDeleted = Array.from(new Set([...deletedStaffRef.current, ...idsToBlacklist]));
    setDeletedStaffIds(newDeleted);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}DELETED_STAFF_IDS`, JSON.stringify(newDeleted));
    } catch {}

    const next = staffRef.current.filter(s => !idsToBlacklist.includes(s.id) && (!match?.username || s.username !== match.username));
    staffRef.current = next;
    setStaff(next);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}STAFF`, JSON.stringify(stripPasswordsFromStaffList(next)));
    } catch {}
    logActivity('STAFF_LOGOUT', `Removed staff member ${match?.name || id}`, { staffId: id });

    const staffDelTask: PendingDeleteTask = {
      key: `STAFF_DELETE:${String(id).trim().toLowerCase()}`,
      kind: 'STAFF_DELETE',
      staffId: id,
      username: match?.username,
      phone: match?.phone,
      email: match?.email
    };
    enqueuePendingDelete(staffDelTask);
    executePendingDeleteTask(staffDelTask).catch(() => {});
    triggerDebouncedFullBackupToSheets(500);
  };

  const updateStaffHours = (id: string, hoursToAdd: number) => {
    setStaff(prev => prev.map(emp => {
      if (emp.id === id) {
        const newHours = emp.workedHoursThisMonth + hoursToAdd;
        return {
          ...emp,
          workedHoursThisMonth: newHours,
          totalShiftsCompleted: emp.totalShiftsCompleted + Math.floor(hoursToAdd / 8)
        };
      }
      return emp;
    }));
  };

  const updateStaffStatus = (id: string, status: StaffEmployee['status']) => {
    setStaff(prev => prev.map(emp => (emp.id === id ? { ...emp, status } : emp)));
    triggerDebouncedFullBackupToSheets(1000);
  };

  const updateStaffCredentials = (id: string, updates: Partial<Omit<StaffEmployee, 'id'>>) => {
    const nowIso = new Date().toISOString();
    const prevList = staffRef.current;
    let found = false;
    const rawNewPass = typeof updates.password === 'string' && updates.password.trim() !== '' ? updates.password.trim() : '';
    const updated = prevList.map(emp => {
      if (emp.id === id) {
        found = true;
        return {
          ...emp,
          ...updates,
          password: '',
          hasCustomPassword: rawNewPass ? true : emp.hasCustomPassword,
          id, // Ensure ID remains immutable
          updatedAt: nowIso
        };
      }
      return emp;
    });

    if (!found) {
      const uTarget = updates.username?.trim().toLowerCase();
      const pTarget = updates.phone ? updates.phone.replace(/[^0-9]/g, '').slice(-10) : '';
      const idx = updated.findIndex(e => {
        if (uTarget && e.username && e.username.trim().toLowerCase() === uTarget) return true;
        if (pTarget && e.phone && e.phone.replace(/[^0-9]/g, '').slice(-10) === pTarget) return true;
        return false;
      });
      if (idx >= 0) {
        found = true;
        updated[idx] = {
          ...updated[idx],
          ...updates,
          password: '',
          hasCustomPassword: rawNewPass ? true : updated[idx].hasCustomPassword,
          updatedAt: nowIso
        };
      }
    }

    const cleaned = stripPasswordsFromStaffList(deduplicateAndCleanStaff(updated));
    staffRef.current = cleaned;
    setStaff(cleaned);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}STAFF`, JSON.stringify(cleaned));
    } catch {}

    const target = cleaned.find(e => e.id === id) ||
                   (updates.username ? cleaned.find(e => e.username && e.username.toLowerCase() === updates.username!.toLowerCase()) : undefined) ||
                   (updates.name ? cleaned.find(e => e.name && e.name.toLowerCase() === updates.name!.toLowerCase()) : undefined);

    if (target) {
      const nowTs = Date.now();
      if (target.id) dirtyStaffUpdatesRef.current.set(target.id.toLowerCase(), { staff: target, timestamp: nowTs });
      if (target.username) dirtyStaffUpdatesRef.current.set(target.username.toLowerCase(), { staff: target, timestamp: nowTs });
      if (target.phone) {
        const pDigits = target.phone.replace(/[^0-9]/g, '').slice(-10);
        if (pDigits) dirtyStaffUpdatesRef.current.set(pDigits, { staff: target, timestamp: nowTs });
      }
      // Forward non-empty new password only over HTTPS POST to Google Apps Script, never keeping it in client storage
      syncStaffToGoogleSheets(rawNewPass ? { ...target, password: rawNewPass } : target).catch(() => {});
    }

    triggerDebouncedFullBackupToSheets(500, cleaned);
    logActivity(
      'STAFF_UPDATED',
      `Updated login credentials & profile for staff member (${updates.name || id})`,
      { staffId: id, name: updates.name, role: updates.role }
    );
  };

  const forceLogoutStaff = (staffId: string) => {
    const now = new Date().toISOString();
    const targetEmp = staffRef.current.find(s => s.id === staffId);
    const staffName = targetEmp?.name || '';
    const center = centers.find(c => c.id === targetEmp?.assignedCenterId);
    const centerCode = center?.code || 'ATL-MAIN';

    const nextStaff = staffRef.current.map(s =>
      s.id === staffId ? { ...s, isLoggedIn: false, lastLogoutAt: now } : s
    );
    staffRef.current = nextStaff;
    setStaff(nextStaff);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}STAFF`, JSON.stringify(stripPasswordsFromStaffList(nextStaff)));
    } catch {}

    setAttendanceLogs(prev => prev.map(att => {
      if (att.staffId === staffId && att.status === 'ONLINE') {
        const loginTime = new Date(att.loginAt).getTime();
        const logoutTime = new Date(now).getTime();
        const duration = Math.max(1, Math.round((logoutTime - loginTime) / 60000));
        return {
          ...att,
          logoutAt: now,
          durationMinutes: duration,
          status: 'LOGGED_OUT'
        };
      }
      return att;
    }));

    logActivity('STAFF_LOGOUT', `Admin ended session for ${staffName || staffId} (Center: ${centerCode || 'ATL-MAIN'})`, {
      staffId,
      forcedBy: currentUser?.name || 'Super Admin'
    });
  };

  const clearActivities = () => { setActivities([]); try { localStorage.setItem(`${STORAGE_PREFIX}ACTIVITIES`, "[]"); } catch (e) {} };
  const deleteAttendanceLog = (logId: string) => {
    const newDeleted = Array.from(new Set([...deletedAttendanceIds, logId]));
    setDeletedAttendanceIds(newDeleted);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}DELETED_ATTENDANCE_IDS`, JSON.stringify(newDeleted));
    } catch (e) {}

    setAttendanceLogs(prev => {
      const updated = prev.filter(a => a.id !== logId);
      try {
        localStorage.setItem(`${STORAGE_PREFIX}ATTENDANCE`, JSON.stringify(updated));
      } catch (e) {
        console.warn(e);
      }
      return updated;
    });
    logActivity('SYNC_PERFORMED', `Admin deleted attendance record #${logId}`);
    deleteAttendanceFromGoogleSheets(logId).catch(() => {});
    triggerDebouncedFullBackupToSheets(500);
  };

  const addExpense = (expenseData: Omit<OperatingExpense, 'id'>) => {
    const newExp: OperatingExpense = {
      ...expenseData,
      id: `exp-${Date.now().toString().slice(-4)}`,
      syncedToGoogleSheets: false
    };
    setAllExpenses(prev => {
      const next = [newExp, ...prev];
      try {
        localStorage.setItem(`${STORAGE_PREFIX}EXPENSES`, JSON.stringify(next));
      } catch (e) {
        console.warn(e);
      }
      return next;
    });
    pushCurrentStateToCloud({ expenses: [newExp, ...allExpenses] });
    logActivity('EXPENSE_LOGGED', `Logged expense voucher ₹${newExp.amount} (${newExp.category} - ${newExp.title} via ${newExp.paymentMode})`, {
      expenseId: newExp.id,
      amount: newExp.amount
    });
    // Live Sync to Google Sheets
    syncExpenseToGoogleSheets(newExp).then(res => {
      if (res.success) {
        setAllExpenses(prev => {
          const next = prev.map(e => (e.id === newExp.id ? { ...e, syncedToGoogleSheets: true } : e));
          try {
            localStorage.setItem(`${STORAGE_PREFIX}EXPENSES`, JSON.stringify(next));
          } catch (e) {}
          return next;
        });
      }
    }).catch(console.warn);
    triggerDebouncedFullBackupToSheets(1000);
  };

  const addTest = (testData: Omit<DiagnosticTestItem, 'id'>) => {
    const newT: DiagnosticTestItem = {
      ...testData,
      id: `t-${Date.now().toString().slice(-4)}`,
      subDepartment: testData.subDepartment || resolveTestSubDepartment(testData)
    };
    setTests(prev => {
      const next = [newT, ...prev];
      try {
        localStorage.setItem(`${STORAGE_PREFIX}TESTS`, JSON.stringify(next));
      } catch (e) {}
      return next;
    });
    // Immediately attempt individual test price update and trigger background full catalog sync
    updateTestPriceInGoogleSheets(newT).catch(console.warn);
    syncFullTestCatalogToGoogleSheets([newT, ...tests]).catch(console.warn);
    logActivity('TEST_ADDED', `Added new diagnostic test to catalog: ${newT.name} (₹${newT.price})`, { testId: newT.id });
  };

  const updateTest = (id: string, updates: Partial<DiagnosticTestItem>) => {
    let updatedItem: DiagnosticTestItem | undefined;
    setTests(prev => {
      const next = prev.map(t => {
        if (t.id === id) {
          const merged = { ...t, ...updates };
          updatedItem = {
            ...merged,
            subDepartment: updates.subDepartment || t.subDepartment || resolveTestSubDepartment(merged)
          };
          return updatedItem;
        }
        return t;
      });
      return next;
    });
    if (updatedItem) {
      updateTestPriceInGoogleSheets(updatedItem).catch(console.warn);
    }
    logActivity('TEST_MODIFIED', `Updated catalog test details for test #${id}`, { testId: id, updates });
  };

  const syncCatalogToSheets = async () => {
    const res = await syncFullTestCatalogToGoogleSheets(tests);
    logActivity('SYNC_PERFORMED', `Pushed ${tests.length} tests and price catalog to Google Sheets`);
    return res;
  };

  const reloadCatalogFromSheets = async () => {
    const res = await fetchTestsFromGoogleSheets();
    if (res.success && res.tests && res.tests.length > 0) {
      const liveDelTests = getLiveDeletedTestIds();
      const sanitized = res.tests
        .filter(t => !liveDelTests.has(String(t.id || '').trim().toLowerCase()) && !liveDelTests.has(String(t.code || '').trim().toLowerCase()) && !liveDelTests.has(String(t.name || '').trim().toLowerCase()))
        .map(t => ({
          ...t,
          subDepartment: t.subDepartment || resolveTestSubDepartment(t)
        }));
      setTests(prev => {
        const fetchedIds = new Set(sanitized.map(t => String(t.id || '').trim().toLowerCase()));
        const fetchedCodes = new Set(sanitized.map(t => String(t.code || '').trim().toLowerCase()));
        const fetchedNames = new Set(sanitized.map(t => String(t.name || '').trim().toLowerCase()));
        
        const localOnlyTests = prev.filter(t => {
          const id = String(t.id || '').trim().toLowerCase();
          const code = String(t.code || '').trim().toLowerCase();
          const name = String(t.name || '').trim().toLowerCase();
          const isDeleted = liveDelTests.has(id) || liveDelTests.has(code) || liveDelTests.has(name);
          return !isDeleted && !fetchedIds.has(id) && (!code || !fetchedCodes.has(code)) && (!name || !fetchedNames.has(name));
        });

        return [...localOnlyTests, ...sanitized];
      });
      logActivity('SYNC_PERFORMED', `Reloaded ${sanitized.length} tests and live prices from Google Sheets`);
      return { success: true, message: `Successfully updated ${sanitized.length} tests with live prices from Google Sheets!` };
    }
    return { success: false, message: res.message };
  };

  const deleteTest = (id: string) => {
    const t = tests.find(item => item.id === id || item.code === id);
    const idsToBlacklist: string[] = [id];
    if (t?.code) idsToBlacklist.push(t.code);
    if (t?.name) idsToBlacklist.push(t.name);

    const newDeleted = Array.from(new Set([...deletedTestIds, ...idsToBlacklist]));
    setDeletedTestIds(newDeleted);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}DELETED_TEST_IDS`, JSON.stringify(newDeleted));
    } catch (e) {}

    setTests(prev => {
      const next = prev.filter(item => !idsToBlacklist.includes(item.id) && (!item.code || !idsToBlacklist.includes(item.code)));
      try {
        localStorage.setItem(`${STORAGE_PREFIX}TESTS`, JSON.stringify(next));
      } catch (e) {}
      return next;
    });
    logActivity('TEST_DELETED', `Removed test ${t?.name || id} from catalog`, { testId: id });
    const testDelTask: PendingDeleteTask = {
      key: `TEST_DELETE:${String(id).trim().toLowerCase()}`,
      kind: 'TEST_DELETE',
      testId: id,
      name: t?.name,
      code: t?.code
    };
    enqueuePendingDelete(testDelTask);
    executePendingDeleteTask(testDelTask).catch(() => {});
    triggerDebouncedFullBackupToSheets(500);
  };

  const financialSummary: FinancialSummary = useMemo(() => {
    const activeOrders = orders;
    const activeExpensesList = expenses;

    const grossRevenue = activeOrders.reduce((sum, o) => sum + o.subtotal, 0);
    const discountsGiven = activeOrders.reduce((sum, o) => sum + o.discountAmount, 0);
    const netRevenue = grossRevenue - discountsGiven;
    const collectedAmount = activeOrders.reduce((sum, o) => sum + o.paidAmount, 0);
    const pendingDueAmount = activeOrders.reduce((sum, o) => sum + o.dueAmount, 0);
    const totalRefunds = activeOrders.reduce((sum, o) => sum + (o.refundAmount || 0), 0);

    // Cash and Online breakdown with full split payment support
    const cashIncome = activeOrders.reduce((sum, o) => {
      const split = getOrderPaymentSplit(o);
      const refund = o.refundMode === 'Cash' ? (o.refundAmount || 0) : 0;
      return sum + Math.max(0, split.cash - refund);
    }, 0);

    const onlineIncome = activeOrders.reduce((sum, o) => {
      const split = getOrderPaymentSplit(o);
      const refund = o.refundMode && o.refundMode !== 'Cash' ? (o.refundAmount || 0) : 0;
      return sum + Math.max(0, split.online - refund);
    }, 0);

    const isCenterManager = currentRole === 'CENTER_MANAGER';

    const totalOperatingExpenses = activeExpensesList.reduce((sum, e) => sum + e.amount, 0);

    // Rule: Center Manager cannot see staff salary and payroll
    const totalPayrollExpenses = isCenterManager ? 0 : staff.reduce((sum, emp) => {
      if (currentRole === 'SUPER_ADMIN' || emp.assignedCenterId === selectedCenter.id) {
        return sum + emp.monthlySalary;
      }
      return sum;
    }, 0);

    const totalOutflow = totalOperatingExpenses + totalPayrollExpenses;
    const netProfit = collectedAmount - totalRefunds - totalOutflow;
    const netRealized = Math.max(0, collectedAmount - totalRefunds);
    const profitMarginPct = netRealized > 0 ? Math.round((netProfit / netRealized) * 100 * 10) / 10 : 0;

    return {
      grossRevenue,
      discountsGiven,
      netRevenue,
      collectedAmount,
      cashIncome,
      onlineIncome,
      totalRefunds,
      pendingDueAmount,
      totalOperatingExpenses,
      totalPayrollExpenses,
      totalOutflow,
      netProfit,
      profitMarginPct
    };
  }, [orders, expenses, staff, currentRole, selectedCenter]);

  const resetAllData = () => {
    const activeToken = getAuthSessionToken();
    const activeAuthJson = (() => {
      try { return localStorage.getItem(AUTH_STORAGE_KEY); } catch { return null; }
    })();
    localStorage.clear();
    if (activeAuthJson) {
      try { localStorage.setItem(AUTH_STORAGE_KEY, activeAuthJson); } catch {}
    }
    if (activeToken) {
      setAuthSessionToken(activeToken);
    }
    setTests(INITIAL_TESTS);
    setReferrers([]);
    setPatients([]);
    setAllOrders([]);
    setReports([]);
    reportsRef.current = [];
    dirtyReportUpdatesRef.current.clear();
    dirtyOrderUpdatesRef.current.clear();
    dirtyReferrerUpdatesRef.current.clear();
    setStaff(CLEAN_STAFF);
    setAllExpenses([]);
    setCenters(INITIAL_CENTERS);
    setActivities([]);
    setAttendanceLogs([]);
    setDoctorRoster([]);
    pullOrdersFromGoogleSheets(true).catch(() => {});
  };

  const contextValue = useMemo<DiagnosticContextType>(() => ({
    isAuthenticated,
    currentUser,
    login,
    loginPatientPortal,
    logout,
    hasPermission,
    currentRole,
    setCurrentRole,
    currentStaffId,
    setCurrentStaffId,
    currentStaff,
    selectedCenter,
    setSelectedCenter,
    centers,
    addCenter,
    isCenterLocked,
    tests,
    addTest,
    updateTest,
    deleteTest,
    syncCatalogToSheets,
    reloadCatalogFromSheets,
    referrers,
    pendingReferrers,
    approvedReferrers,
    addReferringDoctor,
    approveReferringDoctor,
    updateReferringDoctor,
    rejectReferringDoctor,
    deleteReferringDoctor,
    updateDoctorCommission,
    recordDoctorPayout,
    sendWelcomeDoctorWhatsApp,
    doctorRoster,
    addDoctorToRoster,
    updateDoctorRoster,
    deleteDoctorFromRoster,
    getDoctorWhatsAppUrl,
    patients: activePatients,
    allPatients: patients,
    deletedPatientIds,
    registerPatient,
    updatePatient,
    deletePatient,
    sendWelcomePatientWhatsApp,
    orders,
    allOrders,
    purgeDuplicateOrders,
    createOrder,
    updateOrder,
    orderBeingEdited,
    startEditingOrder,
    cancelEditingOrder,
    updateOrderStatus,
    markSampleCollected,
    rejectSample,
    markPaymentReceived,
    processOrderRefund,
    pendingDeletions,
    requestDeleteOrder,
    approveDeleteOrder,
    rejectDeleteOrder,
    requestDeletePatient,
    approveDeletePatient,
    rejectDeletePatient,
    requestDeleteExpense,
    approveDeleteExpense,
    rejectDeleteExpense,
    requestDeleteAppointment,
    approveDeleteAppointment,
    rejectDeleteAppointment,
    appointments,
    allAppointments,
    addAppointment,
    updateAppointment,
    updateAppointmentStatus,
    deleteAppointment,
    reports,
    getReportsByOrderId,
    getReportByOrderId,
    saveReportDraft,
    authorizeReport,
    amendReport,
    dispatchReportViaWhatsApp,
    dispatchReportViaEmail,
    staff,
    addStaff,
    deleteStaff,
    updateStaffHours,
    updateStaffStatus,
    updateStaffCredentials,
    sendWelcomeStaffWhatsApp,
    forceLogoutStaff,
    deleteAttendanceLog,
    activities,
    logActivity, clearActivities,
    attendanceLogs,
    expenses,
    allExpenses,
    addExpense,
    financialSummary,
    googleSheetsConfig,
    updateGoogleSheetsUrl,
    activePatientUHID,
    setActivePatientUHID,
    activeReferrerId,
    setActiveReferrerId,
    activeReportToView,
    setActiveReportToView,
    resetAllData,
    isOnline,
    unsyncedOrdersCount,
    syncOfflineQueue,
    pullOrdersFromGoogleSheets,
    lastCloudSyncTime,
    cloudSyncStatus,
    syncWithGlobalCloud,
    pushCurrentStateToCloud,
    triggerFullTwoWaySync,
    triggerDebouncedFullBackupToSheets
  }), [
    isAuthenticated,
    currentUser,
    currentRole,
    currentStaffId,
    currentStaff,
    selectedCenter,
    centers,
    isCenterLocked,
    tests,
    referrers,
    pendingReferrers,
    approvedReferrers,
    doctorRoster,
    activePatients,
    patients,
    deletedPatientIds,
    orders,
    allOrders,
    orderBeingEdited,
    pendingDeletions,
    appointments,
    allAppointments,
    reports,
    staff,
    activities,
    attendanceLogs,
    expenses,
    allExpenses,
    financialSummary,
    googleSheetsConfig,
    activePatientUHID,
    activeReferrerId,
    activeReportToView,
    isOnline,
    unsyncedOrdersCount,
    lastCloudSyncTime,
    cloudSyncStatus
  ]);

  return (
    <DiagnosticContext.Provider value={contextValue}>
      {children}
    </DiagnosticContext.Provider>
  );
};

export const useDiagnostic = () => {
  const context = useContext(DiagnosticContext);
  if (!context) {
    throw new Error('useDiagnostic must be used within a DiagnosticProvider');
  }
  return context;
};
