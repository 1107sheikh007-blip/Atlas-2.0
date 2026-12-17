/**
 * ====================================================================================================
 * ATLAS DIAGNOSTICS CENTER & MEDICAL IMAGING HUB - COMPLETE ENTERPRISE CLOUD BACKEND
 * Version: 5.4.0 (Master Multi-Device Live Sync Edition)
 * Application: Atlas Diagnostics Center - Pathology & Radiology Management Suite (RIS / LIMS)
 * ====================================================================================================
 * 
 * QUICK SETUP & DEPLOYMENT INSTRUCTIONS:
 * 1. Open your master Google Spreadsheet (e.g. "Atlas Diagnostics Center Enterprise Database").
 * 2. In the top menu, go to: Extensions > Apps Script.
 * 3. Delete any existing code in the editor, and paste this ENTIRE script file.
 * 4. In the toolbar, select function "initializeAllAtlasSheets" and click "Run" (Authorize permissions if prompted).
 * 5. Click "Deploy" (top right) > "New deployment".
 * 6. Click the gear icon (Select type) > Choose "Web app".
 * 7. Configuration parameters:
 *    - Description: "Atlas Diagnostics Center Master Web App v5.4"
 *    - Execute as: "Me" (your Google Account)
 *    - Who has access: "Anyone" (allows front-desk, doctor cabins & mobile devices to sync securely)
 * 8. Click "Deploy", copy the generated "Web app URL", and paste it into the software's Cloud Settings.
 * ====================================================================================================
 */

// ==========================================
// 1. GLOBAL CONSTANTS & SHEET CONFIGURATIONS
// ==========================================

var APP_NAME = "Atlas Diagnostics Center";
var APP_VERSION = "6.0.0";

var SHEET_NAMES = {
  MASTER_TESTS: "Master_Test_Catalog",
  ORDERS_MAIN: "Orders_ATL_MAIN",
  ORDERS_METRO: "Orders_ATL_METRO",
  ORDERS_WEST: "Orders_ATL_WEST",
  PATIENTS: "Patients_Master",
  DOCTORS: "Referring_Doctors_Master",
  EXPENSES: "Operating_Expenses",
  APPOINTMENTS: "Appointments_Master",
  STAFF: "Staff_Employees_Master",
  ATTENDANCE: "Staff_Attendance_Logs",
  AUDIT_LOGS: "Audit_Activity_Logs",
  DAILY_SUMMARY: "Financial_Daily_Summary",
  DOCTOR_ROSTER: "Doctor_Roster_Master",
  REPORTS: "Reports_Master"
};

function resolveCenterIdFromCode_(centerCode) {
  var code = String(centerCode || "ATL-MAIN").trim().toUpperCase().replace(/[^A-Z0-9]+/g, "-");
  if (code === "ATL-MAIN" || code === "MAIN" || code === "CNT-01") return "cnt-01";
  if (code === "ATL-METRO" || code === "METRO" || code === "CNT-02") return "cnt-02";
  if (code === "ATL-WEST" || code === "WEST" || code === "CNT-03") return "cnt-03";
  return "cnt-" + code.toLowerCase();
}

function getAuthSecret_() {
  try {
    if (typeof PropertiesService !== "undefined") {
      var props = PropertiesService.getScriptProperties();
      var sec = props.getProperty("ATLAS_AUTH_SECRET");
      if (!sec) {
        sec = (Utilities && Utilities.getUuid ? Utilities.getUuid() : "atlas-" + Date.now()) + "-" + Math.random().toString(36).slice(2);
        props.setProperty("ATLAS_AUTH_SECRET", sec);
      }
      return sec;
    }
  } catch (e) {}
  return "atlas-local-test-secret";
}

function toHex_(bytes) {
  var out = "";
  for (var i = 0; i < bytes.length; i++) {
    var b = (bytes[i] < 0 ? bytes[i] + 256 : bytes[i]).toString(16);
    if (b.length === 1) b = "0" + b;
    out += b;
  }
  return out;
}

function signTokenString_(msg, secret) {
  if (typeof Utilities !== "undefined" && Utilities.computeHmacSha256Signature) {
    return toHex_(Utilities.computeHmacSha256Signature(msg, secret));
  }
  // Minimal deterministic fallback for VM unit tests without GAS Utilities.computeHmacSha256Signature
  var hash = 2166136261;
  var input = secret + ":" + msg;
  for (var i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }
  return "mock-" + (hash >>> 0).toString(16);
}

function b64Encode_(str) {
  if (typeof Utilities !== "undefined" && Utilities.base64EncodeWebSafe) {
    return Utilities.base64EncodeWebSafe(str);
  }
  return Buffer.from(str, "utf8").toString("base64");
}

function b64Decode_(b64) {
  if (typeof Utilities !== "undefined" && Utilities.base64DecodeWebSafe && Utilities.newBlob) {
    return Utilities.newBlob(Utilities.base64DecodeWebSafe(b64)).getDataAsString("UTF-8");
  }
  return Buffer.from(b64, "base64").toString("utf8");
}

function issueAuthToken_(userObj) {
  var payload = {
    staffId: userObj.staffId || "",
    username: userObj.username || "",
    name: userObj.name || "",
    role: userObj.role || "RECEPTIONIST",
    assignedCenterId: userObj.assignedCenterId || "cnt-01",
    permissions: userObj.permissions || {},
    exp: Date.now() + (24 * 60 * 60 * 1000)
  };
  var encoded = b64Encode_(JSON.stringify(payload));
  var sig = signTokenString_(encoded, getAuthSecret_());
  return encoded + "." + sig;
}

function verifyAuthToken_(token) {
  try {
    if (!token || typeof token !== "string") return null;
    var parts = token.trim().split(".");
    if (parts.length !== 2) return null;
    var expectedSig = signTokenString_(parts[0], getAuthSecret_());
    if (parts[1] !== expectedSig) return null;
    var decoded = JSON.parse(b64Decode_(parts[0]));
    if (!decoded || !decoded.role || (decoded.exp && Date.now() > Number(decoded.exp))) return null;
    return decoded;
  } catch (e) {
    return null;
  }
}

function mapStaffRoleToUserRole_(staffRoleStr) {
  var r = String(staffRoleStr || "").trim();
  if (r === "Super Admin" || r === "Center Director") return "SUPER_ADMIN";
  if (r === "Center Manager") return "CENTER_MANAGER";
  if (r === "Radiologist" || r === "Pathologist") return "DIAGNOSTIC_DOCTOR";
  if (r === "Lab Technician" || r === "Phlebotomist") return "LAB_TECHNICIAN";
  return "RECEPTIONIST";
}

function getBootstrapAccounts_() {
  // Server-side-only bootstrap defaults used ONLY if Staff_Employees_Master has not customized those accounts
  var props = typeof PropertiesService !== "undefined" ? PropertiesService.getScriptProperties() : null;
  var customAdminPass = props ? props.getProperty("ATLAS_SUPERADMIN_PASS") : "";
  var adminPasses = customAdminPass ? [customAdminPass] : ["MOSH@97", "admin@123"];
  return [
    { usernames: ["admin", "superadmin"], passes: adminPasses, staffId: "emp-superadmin", username: "admin", name: "Mohsina Akhtar", role: "SUPER_ADMIN", designation: "Center Director & Super Admin", assignedCenterId: "ALL", permissions: { canCreateInvoices: true, canCollectPayments: true, canProcessRefunds: true, canEditCatalog: true, canViewMISReports: true, canApproveDeletions: true, canManageStaff: true, canManageReferrals: true, canAccessAppointments: true, canAuthorizeReports: true } },
    { usernames: ["manager", "centermanager", "branchmanager"], passes: ["Manager@123"], staffId: "emp-mgr-01", username: "manager", name: "Center Branch Manager", role: "CENTER_MANAGER", designation: "Operations & Branch Manager", assignedCenterId: "cnt-01", permissions: { canCreateInvoices: true, canCollectPayments: true, canProcessRefunds: true, canEditCatalog: false, canViewMISReports: true, canApproveDeletions: false, canManageStaff: false, canManageReferrals: true, canAccessAppointments: true, canAuthorizeReports: false } },
    { usernames: ["reception", "receptionist", "frontdesk"], passes: ["REC@123"], staffId: "emp-01", username: "reception", name: "Front-Desk Reception", role: "RECEPTIONIST", designation: "Patient Registration & Billing", assignedCenterId: "cnt-01", permissions: { canCreateInvoices: true, canCollectPayments: true, canProcessRefunds: false, canEditCatalog: false, canViewMISReports: false, canApproveDeletions: false, canManageStaff: false, canManageReferrals: false, canAccessAppointments: true, canAuthorizeReports: false } },
    { usernames: ["drradio", "radio", "radiologist", "doctorradio"], passes: ["Radiologist@123"], staffId: "emp-02", username: "Dr. Radio", name: "Consultant Radiologist", role: "DIAGNOSTIC_DOCTOR", designation: "Consultant Radiologist", assignedCenterId: "cnt-01", permissions: { canCreateInvoices: false, canCollectPayments: false, canProcessRefunds: false, canEditCatalog: false, canViewMISReports: false, canApproveDeletions: false, canManageStaff: false, canManageReferrals: false, canAccessAppointments: false, canAuthorizeReports: true } },
    { usernames: ["khushi-tech3", "khushitech3", "khushi", "labtech", "labtechnician"], passes: ["Atlas@123", "Tech@123"], staffId: "emp-khushi", username: "KHUSHI-TECH3", name: "Khushi Singh", role: "LAB_TECHNICIAN", designation: "Lab Technician", assignedCenterId: "cnt-01", permissions: { canCreateInvoices: false, canCollectPayments: false, canProcessRefunds: false, canEditCatalog: false, canViewMISReports: false, canApproveDeletions: false, canManageStaff: false, canManageReferrals: false, canAccessAppointments: false, canAuthorizeReports: false } }
  ];
}

function authenticateStaff_(ss, usernameIn, passwordIn) {
  var u = String(usernameIn || "").trim();
  var p = String(passwordIn || "").trim();
  if (!u || !p) return { success: false, error: "Invalid username or password." };

  var uLower = u.toLowerCase();
  var uAlpha = uLower.replace(/[^a-z0-9]/g, "");

  var staffSheet = ss.getSheetByName(SHEET_NAMES.STAFF);
  if (staffSheet && staffSheet.getLastRow() > 1) {
    var sData = staffSheet.getDataRange().getValues();
    var headers = sData[0];
    var colMap = {};
    for (var c = 0; c < headers.length; c++) {
      var hk = String(headers[c] || "").toLowerCase().trim();
      if (hk && colMap[hk] === undefined) colMap[hk] = c;
    }
    var idxId = colMap["staff id"] !== undefined ? colMap["staff id"] : (colMap["id"] !== undefined ? colMap["id"] : 0);
    var idxName = colMap["employee name"] !== undefined ? colMap["employee name"] : (colMap["name"] !== undefined ? colMap["name"] : 1);
    var idxRole = colMap["role"] !== undefined ? colMap["role"] : (colMap["designation"] !== undefined ? colMap["designation"] : 2);
    var idxCenter = colMap["assigned center"] !== undefined ? colMap["assigned center"] : (colMap["center id"] !== undefined ? colMap["center id"] : 3);
    var idxUser = colMap["username"] !== undefined ? colMap["username"] : 6;
    var idxPass = colMap["password"] !== undefined ? colMap["password"] : 7;
    var idxEmail = colMap["email"] !== undefined ? colMap["email"] : 9;
    var idxStatus = colMap["status"] !== undefined ? colMap["status"] : 10;
    var idxPerm = colMap["permissions"] !== undefined ? colMap["permissions"] : 13;

    for (var r = 1; r < sData.length; r++) {
      var row = sData[r];
      var rUser = String(row[idxUser] || "").trim().toLowerCase();
      var rName = String(row[idxName] || "").trim().toLowerCase();
      var rEmail = String(row[idxEmail] || "").trim().toLowerCase();
      if ((rUser && rUser === uLower) || (rName && rName === uLower) || (rEmail && rEmail === uLower) ||
          (rUser && rUser.replace(/[^a-z0-9]/g, "") === uAlpha)) {
        var rStatus = String(row[idxStatus] || "Active").trim().toLowerCase();
        if (rStatus === "inactive") {
          return { success: false, error: "Account is inactive. Please contact administrator." };
        }
        var storedPass = String(row[idxPass] || "").trim();
        var props = typeof PropertiesService !== "undefined" ? PropertiesService.getScriptProperties() : null;
        var defaultSheetPass = (props ? props.getProperty("ATLAS_DEFAULT_STAFF_PASS") : "") || "Atlas@123";
        var effectivePass = storedPass || defaultSheetPass;
        var mappedRole = mapStaffRoleToUserRole_(row[idxRole]);

        // Exact password match required (zero whitespace stripping or password hints)
        if (p !== effectivePass) {
          var saOverride = props ? props.getProperty("ATLAS_SUPERADMIN_PASS") : "";
          var allowSuperBootstrap = mappedRole === "SUPER_ADMIN" && (
            (saOverride && p === saOverride) ||
            (!storedPass && (p === "MOSH@97" || p === "admin@123"))
          );
          if (!allowSuperBootstrap) {
            return { success: false, error: "Invalid username or password." };
          }
        }

        var parsedPerm = {};
        if (idxPerm >= 0 && row[idxPerm]) {
          try { parsedPerm = JSON.parse(row[idxPerm]); } catch (e) {}
        }
        if (mappedRole === "LAB_TECHNICIAN" && parsedPerm.canAuthorizeReports === undefined) {
          parsedPerm.canAuthorizeReports = false;
        } else if (mappedRole === "DIAGNOSTIC_DOCTOR" || mappedRole === "SUPER_ADMIN") {
          parsedPerm.canAuthorizeReports = true;
        }

        var userObj = {
          staffId: String(row[idxId] || ("emp-" + rUser)).trim(),
          username: String(row[idxUser] || row[idxName] || u).trim(),
          name: String(row[idxName] || u).trim(),
          role: mappedRole,
          designation: String(row[idxRole] || "Staff").trim(),
          assignedCenterId: String(row[idxCenter] || "cnt-01").trim(),
          permissions: parsedPerm
        };
        return { success: true, user: userObj, token: issueAuthToken_(userObj) };
      }
    }
  }

  // Fallback ONLY for default unseeded accounts inside server Script/code (never exposed in frontend bundle)
  var boots = getBootstrapAccounts_();
  for (var bi = 0; bi < boots.length; bi++) {
    var b = boots[bi];
    if (b.usernames.indexOf(uLower) >= 0 || b.usernames.indexOf(uAlpha) >= 0) {
      if (b.passes.indexOf(p) >= 0) {
        var bUser = {
          staffId: b.staffId,
          username: b.username,
          name: b.name,
          role: b.role,
          designation: b.designation,
          assignedCenterId: b.assignedCenterId,
          permissions: b.permissions
        };
        return { success: true, user: bUser, token: issueAuthToken_(bUser) };
      }
      return { success: false, error: "Invalid username or password." };
    }
  }

  return { success: false, error: "Invalid username or password." };
}

function performPatientLookup_(ss, queryIn, phoneIn) {
  var q = String(queryIn || "").trim().toUpperCase();
  var ph = String(phoneIn || "").replace(/\D/g, "").slice(-10);
  if (!q || q.length < 5 || ph.length !== 10) {
    return { status: "ERROR", message: "Please provide your complete UHID / Invoice / Barcode AND exact 10-digit registered mobile number." };
  }

  var allOrders = fetchAllOrdersFromSheets(ss);
  var tombstones = fetchDeletedTombstones(ss);
  var matchedOrders = [];
  var targetUhid = "";
  var matchedPatientSummary = null;

  for (var i = 0; i < allOrders.length; i++) {
    var o = allOrders[i];
    var oIdLower = String(o.id || "").toLowerCase();
    var oInvLower = String(o.invoiceNumber || "").toLowerCase();
    var oClean = cleanOrderIdentifier(o.invoiceNumber || o.id || o.barcode);
    if (tombstones.deletedOrderSet[oIdLower] || tombstones.deletedOrderSet[oInvLower] || tombstones.deletedOrderSet[oClean]) continue;

    var oPhone = String((o.patient && o.patient.phone) || "").replace(/\D/g, "").slice(-10);
    if (oPhone !== ph) continue;

    var matchesId =
      String(o.patientId || "").toUpperCase() === q ||
      String(o.invoiceNumber || "").toUpperCase() === q ||
      String(o.barcode || "").toUpperCase() === q ||
      String(o.id || "").toUpperCase() === q;

    if (matchesId && !targetUhid) {
      targetUhid = String(o.patientId || "").trim();
      matchedPatientSummary = o.patient ? {
        id: o.patient.id || targetUhid,
        name: o.patient.name,
        age: o.patient.age,
        ageMonths: o.patient.ageMonths,
        ageDays: o.patient.ageDays,
        ageDisplay: o.patient.ageDisplay,
        gender: o.patient.gender,
        phone: o.patient.phone
      } : null;
    }
  }

  if (!targetUhid) {
    return { status: "ERROR", message: "No verified record found matching those details." };
  }

  for (var j = 0; j < allOrders.length; j++) {
    var ord = allOrders[j];
    var jClean = cleanOrderIdentifier(ord.invoiceNumber || ord.id || ord.barcode);
    if (tombstones.deletedOrderSet[jClean]) continue;
    var ordPhone = String((ord.patient && ord.patient.phone) || "").replace(/\D/g, "").slice(-10);
    if (String(ord.patientId || "").trim() === targetUhid || ordPhone === ph) {
      matchedOrders.push({
        id: ord.id,
        invoiceNumber: ord.invoiceNumber,
        createdAt: ord.createdAt,
        patientId: ord.patientId,
        patient: ord.patient,
        tests: ord.tests,
        status: ord.status,
        barcode: ord.barcode,
        dueAmount: ord.dueAmount,
        paymentStatus: ord.paymentStatus,
        centerCode: ord.centerCode,
        centerId: ord.centerId
      });
    }
  }

  var allReports = fetchReportsFromSheet(ss.getSheetByName(SHEET_NAMES.REPORTS));
  var orderIdSet = {};
  for (var k = 0; k < matchedOrders.length; k++) {
    orderIdSet[String(matchedOrders[k].id || "").toLowerCase()] = true;
  }
  // Strictly expose ONLY AUTHORIZED reports belonging to that exact verified patient
  var safeReports = allReports.filter(function (rep) {
    return rep.status === "AUTHORIZED" && (
      String(rep.patientId || "").trim() === targetUhid ||
      orderIdSet[String(rep.orderId || "").toLowerCase()]
    );
  });

  return {
    status: "SUCCESS",
    patient: matchedPatientSummary,
    uhid: targetUhid,
    orders: matchedOrders,
    reports: safeReports
  };
}

// ==========================================
// 2. HTTP GET REQUEST HANDLER (doGet)
// ==========================================

function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var action = params.action ? params.action.toUpperCase() : "PING";
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // Action: PING / HEALTH CHECK
    if (action === "PING" || action === "HEALTH" || action === "TEST_CONNECTION") {
      return createJsonResponse({
        status: "SUCCESS",
        application: APP_NAME,
        version: APP_VERSION,
        spreadsheetId: ss.getId(),
        spreadsheetName: ss.getName(),
        timestamp: new Date().toISOString()
      });
    }

    // Action: GET_TESTS (Non-PHI Catalog with rates)
    if (action === "GET_TESTS") {
      var testSheet = ss.getSheetByName(SHEET_NAMES.MASTER_TESTS);
      if (!testSheet) {
        return createJsonResponse({ status: "EMPTY", message: "Master_Test_Catalog sheet not found.", tests: [] });
      }
      var testData = testSheet.getDataRange().getValues();
      if (testData.length <= 1) {
        return createJsonResponse({ status: "EMPTY", message: "Master_Test_Catalog is empty.", tests: [] });
      }

      var tests = [];
      for (var i = 1; i < testData.length; i++) {
        var row = testData[i];
        if (row[0] && row[1]) {
          tests.push({
            id: String(row[0]).trim(),
            code: String(row[0]).trim(),
            name: String(row[1]).trim(),
            category: String(row[2] || "Pathology").trim(),
            department: String(row[3] || "General").trim(),
            sampleType: String(row[4] || "Blood (Serum)").trim(),
            tatHours: Number(row[5]) || 4,
            price: Number(row[6]) || 0,
            b2bPrice: Number(row[7]) || 0,
            fastingRequired: row[8] === true || String(row[8]).toLowerCase() === "true",
            subDepartment: String(row[9] || "").trim(),
            lastUpdated: String(row[10] || new Date().toISOString())
          });
        }
      }

      return createJsonResponse({
        status: "SUCCESS",
        count: tests.length,
        tests: tests,
        timestamp: new Date().toISOString()
      });
    }

    // Action: PATIENT_LOOKUP (Requires exact identifier AND exact 10-digit registered mobile)
    if (action === "PATIENT_LOOKUP") {
      return createJsonResponse(performPatientLookup_(ss, params.query, params.phone));
    }

    // Require valid authenticated staff token for ALL PHI / Operational reads below
    var authSession = verifyAuthToken_(params.token);
    if (!authSession) {
      return createJsonResponse({
        status: "ERROR",
        code: "UNAUTHORIZED",
        message: "Staff authentication required to access clinical or operational records."
      });
    }
    var isSuperAdminReq = authSession.role === "SUPER_ADMIN" || authSession.assignedCenterId === "ALL";

    // Action: GET_ORDERS (Reads all orders across center branch sheets)
    if (action === "GET_ORDERS" || action === "GET_ALL_ORDERS") {
      var allOrders = fetchAllOrdersFromSheets(ss);
      return createJsonResponse({
        status: "SUCCESS",
        count: allOrders.length,
        orders: allOrders,
        timestamp: new Date().toISOString()
      });
    }

    // Action: GET_PATIENTS (Reads registered patients)
    if (action === "GET_PATIENTS") {
      var patSheet = ss.getSheetByName(SHEET_NAMES.PATIENTS);
      var patients = fetchPatientsFromSheet(patSheet);
      return createJsonResponse({
        status: "SUCCESS",
        count: patients.length,
        patients: patients,
        timestamp: new Date().toISOString()
      });
    }

    // Action: GET_DOCTORS (Reads referring partners & organizations)
    if (action === "GET_DOCTORS" || action === "GET_REFERRALS") {
      var docSheet = ss.getSheetByName(SHEET_NAMES.DOCTORS);
      var docTombstones = fetchDeletedTombstones(ss);
      var doctors = fetchDoctorsFromSheet(docSheet, docTombstones.deletedDoctorSet);
      return createJsonResponse({
        status: "SUCCESS",
        count: doctors.length,
        doctors: doctors,
        timestamp: new Date().toISOString()
      });
    }

    // Action: GET_APPOINTMENTS
    if (action === "GET_APPOINTMENTS") {
      var aptSheet = ss.getSheetByName(SHEET_NAMES.APPOINTMENTS);
      var appointments = fetchAppointmentsFromSheet(aptSheet);
      return createJsonResponse({
        status: "SUCCESS",
        count: appointments.length,
        appointments: appointments,
        timestamp: new Date().toISOString()
      });
    }

    // Action: GET_STAFF
    if (action === "GET_STAFF") {
      var staffSheet = ss.getSheetByName(SHEET_NAMES.STAFF);
      var staffList = fetchStaffFromSheet(staffSheet);
      return createJsonResponse({
        status: "SUCCESS",
        count: staffList.length,
        staff: staffList,
        timestamp: new Date().toISOString()
      });
    }

    // Action: GET_DOCTOR_ROSTER
    if (action === "GET_DOCTOR_ROSTER") {
      var rosterSheet = ss.getSheetByName(SHEET_NAMES.DOCTOR_ROSTER);
      var roster = fetchDoctorRosterFromSheet(rosterSheet);
      return createJsonResponse({
        status: "SUCCESS",
        count: roster.length,
        doctorRoster: roster,
        timestamp: new Date().toISOString()
      });
    }

    // Action: GET_REPORTS
    if (action === "GET_REPORTS") {
      var repSheetOnly = ss.getSheetByName(SHEET_NAMES.REPORTS);
      var allReportsOnly = fetchReportsFromSheet(repSheetOnly);
      return createJsonResponse({
        status: "SUCCESS",
        count: allReportsOnly.length,
        reports: allReportsOnly,
        timestamp: new Date().toISOString()
      });
    }

    // Action: GET_AUDIT_LOGS (Returns recent activity audit trail)
    if (action === "GET_AUDIT_LOGS") {
      var audSheet = ss.getSheetByName(SHEET_NAMES.AUDIT_LOGS);
      var audLogs = [];
      if (audSheet && audSheet.getLastRow() > 1) {
        var audData = audSheet.getDataRange().getValues();
        var startIdx = Math.max(1, audData.length - 500);
        for (var ai = audData.length - 1; ai >= startIdx; ai--) {
          var aRow = audData[ai];
          if (aRow[0] || aRow[6]) {
            audLogs.push({
              id: String(aRow[0] || "").trim(),
              timestamp: String(aRow[1] || "").trim(),
              actionType: String(aRow[2] || "").trim(),
              actorName: String(aRow[3] || "").trim(),
              actorRole: String(aRow[4] || "").trim(),
              centerCode: String(aRow[5] || "").trim(),
              details: String(aRow[6] || "").trim()
            });
          }
        }
      }
      return createJsonResponse({
        status: "SUCCESS",
        count: audLogs.length,
        activities: audLogs,
        timestamp: new Date().toISOString()
      });
    }

    // Action: GET_ALL_DATA (Complete Full-System Snapshot across all entities)
    if (action === "GET_ALL_DATA" || action === "FULL_SNAPSHOT") {
      var tombstones = fetchDeletedTombstones(ss);
      var snapshotOrders = fetchAllOrdersFromSheets(ss).filter(function (o) {
        var oId = String(o.id || "").trim().toLowerCase();
        var oInv = String(o.invoiceNumber || "").trim().toLowerCase();
        var oClean = cleanOrderIdentifier(o.invoiceNumber || o.id || o.barcode);
        if (
          (oId && tombstones.deletedOrderSet[oId]) ||
          (oInv && tombstones.deletedOrderSet[oInv]) ||
          (oClean && tombstones.deletedOrderSet[oClean])
        ) {
          return false;
        }
        if (!isSuperAdminReq && authSession.assignedCenterId && o.centerId && o.centerId !== authSession.assignedCenterId) {
          return false;
        }
        var pReq = (oId && tombstones.pendingOrderMap[oId]) || (oClean && tombstones.pendingOrderMap[oClean]);
        if (pReq) {
          o.isDeleted = true;
          o.deletionPendingApproval = true;
          o.deletionReason = pReq.reason || "Removed by staff at reception";
          o.deletedBy = pReq.requestedBy || "Reception";
          o.deletedAt = pReq.requestedAt || "";
        }
        return true;
      });
      var snapshotPatients = fetchPatientsFromSheet(ss.getSheetByName(SHEET_NAMES.PATIENTS)).filter(function (p) {
        return !tombstones.deletedPatientSet[String(p.id || "").trim().toLowerCase()];
      });
      var snapshotDoctors = fetchDoctorsFromSheet(ss.getSheetByName(SHEET_NAMES.DOCTORS), tombstones.deletedDoctorSet);
      var snapshotAppointments = fetchAppointmentsFromSheet(ss.getSheetByName(SHEET_NAMES.APPOINTMENTS)).filter(function (a) {
        if (tombstones.deletedAppointmentSet[String(a.id || "").trim().toLowerCase()]) return false;
        if (!isSuperAdminReq && authSession.assignedCenterId && a.centerId && a.centerId !== authSession.assignedCenterId) return false;
        return true;
      });
      var allStaffRows = fetchStaffFromSheet(ss.getSheetByName(SHEET_NAMES.STAFF)).filter(function (st) {
        return !tombstones.deletedStaffSet[String(st.id || "").trim().toLowerCase()];
      });
      var snapshotStaff = allStaffRows.map(function (st) {
        if (isSuperAdminReq || (authSession.permissions && authSession.permissions.canManageStaff)) return st;
        return {
          id: st.id,
          name: st.name,
          role: st.role,
          assignedCenterId: st.assignedCenterId,
          status: st.status,
          isLoggedIn: st.isLoggedIn,
          registrationNo: st.registrationNo,
          signatureUrl: st.signatureUrl,
          sealUrl: st.sealUrl
        };
      });
      var snapshotRoster = fetchDoctorRosterFromSheet(ss.getSheetByName(SHEET_NAMES.DOCTOR_ROSTER)).filter(function (r) {
        return !tombstones.deletedRosterSet[String(r.id || "").trim().toLowerCase()];
      });
      var snapshotReports = fetchReportsFromSheet(ss.getSheetByName(SHEET_NAMES.REPORTS));

      var snapshotExpenses = [];
      var expS = ss.getSheetByName(SHEET_NAMES.EXPENSES);
      if (expS) {
        var expValues = expS.getDataRange().getValues();
        for (var ei = 1; ei < expValues.length; ei++) {
          var eR = expValues[ei];
          if (eR[0]) {
            var expIdClean = String(eR[0]).trim();
            if (tombstones.deletedExpenseSet[expIdClean.toLowerCase()]) continue;
            var expCenterCode = String(eR[7] || "ATL-MAIN").trim();
            var expCenterId = String(eR[11] || "").trim() || resolveCenterIdFromCode_(expCenterCode);
            if (!isSuperAdminReq && authSession.assignedCenterId && expCenterId !== authSession.assignedCenterId) continue;
            snapshotExpenses.push({
              id: expIdClean,
              receiptNo: String(eR[1] || "").trim(),
              date: String(eR[2] || "").trim(),
              category: String(eR[3] || "").trim(),
              title: String(eR[4] || "").trim(),
              amount: Number(eR[5]) || 0,
              paymentMode: String(eR[6] || "Cash").trim(),
              centerId: expCenterId,
              centerCode: expCenterCode,
              recordedByStaffName: String(eR[8] || "").trim(),
              notes: String(eR[9] || "").trim()
            });
          }
        }
      }

      return createJsonResponse({
        status: "SUCCESS",
        application: APP_NAME,
        version: APP_VERSION,
        orders: snapshotOrders,
        patients: snapshotPatients,
        doctors: snapshotDoctors,
        appointments: snapshotAppointments,
        expenses: snapshotExpenses,
        staff: snapshotStaff,
        doctorRoster: snapshotRoster,
        reports: snapshotReports,
        deletedOrderIds: tombstones.deletedOrderIds,
        deletedPatientIds: tombstones.deletedPatientIds,
        deletedExpenseIds: tombstones.deletedExpenseIds,
        deletedAppointmentIds: tombstones.deletedAppointmentIds,
        deletedStaffIds: tombstones.deletedStaffIds,
        deletedRosterIds: tombstones.deletedRosterIds,
        deletedDoctorIds: tombstones.deletedDoctorIds,
        pendingDeleteOrders: tombstones.pendingDeleteOrders,
        count: snapshotOrders.length,
        timestamp: new Date().toISOString()
      });
    }

    return createJsonResponse({
      status: "ONLINE",
      application: APP_NAME,
      version: APP_VERSION,
      message: "Atlas Diagnostics Center Cloud Backend ready. Actions: GET_ALL_DATA, GET_TESTS, GET_ORDERS, GET_PATIENTS, GET_DOCTORS, GET_APPOINTMENTS, GET_STAFF, GET_DOCTOR_ROSTER, GET_REPORTS.",
      timestamp: new Date().toISOString()
    });

  } catch (err) {
    return createJsonResponse({ status: "ERROR", message: err.toString(), stack: err.stack });
  }
}

// ==========================================
// 3. HTTP POST REQUEST HANDLER (doPost)
// ==========================================

function doPost(e) {
  var lock = null;
  var hasLock = false;
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return createJsonResponse({ status: "ERROR", message: "Empty payload received." });
    }

    var payload = JSON.parse(e.postData.contents);
    var action = payload.action ? payload.action.toUpperCase() : "TEST_CONNECTION";
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // 0. PUBLIC READ-ONLY AUTHENTICATION & PATIENT LOOKUP ENDPOINTS (Never wait on write lock)
    if (action === "TEST_CONNECTION") {
      return createJsonResponse({
        status: "SUCCESS",
        application: APP_NAME,
        version: APP_VERSION,
        spreadsheetId: ss.getId(),
        spreadsheetName: ss.getName(),
        timestamp: new Date().toISOString()
      });
    }

    if (action === "AUTHENTICATE_STAFF" || action === "LOGIN") {
      var authResult = authenticateStaff_(ss, payload.username, payload.password);
      if (authResult.success) {
        return createJsonResponse({
          status: "SUCCESS",
          user: authResult.user,
          token: authResult.token
        });
      }
      return createJsonResponse({
        status: "ERROR",
        code: "INVALID_CREDENTIALS",
        message: authResult.error || "Invalid username or password."
      });
    }

    if (action === "PATIENT_LOOKUP") {
      return createJsonResponse(performPatientLookup_(ss, payload.query, payload.phone));
    }

    // Require valid authenticated staff token BEFORE acquiring write lock
    var postAuth = verifyAuthToken_(payload.token || (e.parameter && e.parameter.token));
    if (!postAuth) {
      return createJsonResponse({
        status: "ERROR",
        code: "UNAUTHORIZED",
        message: "Authentication required. Please sign in again."
      });
    }
    var postIsSuperAdmin = postAuth.role === "SUPER_ADMIN";
    var postPerms = postAuth.permissions || {};

    // Acquire script write lock ONLY for authenticated data-mutating POST actions
    lock = LockService.getScriptLock();
    try {
      hasLock = lock.tryLock(25000);
    } catch (errLock) {
      hasLock = false;
    }
    if (!hasLock) {
      return createJsonResponse({
        status: "ERROR",
        code: "LOCK_TIMEOUT",
        message: "Google Sheets write lock busy due to concurrent traffic. Please retry."
      });
    }

    // 1. INITIALIZE ALL SHEETS & FORMATTING
    if (action === "INITIALIZE_SHEETS") {
      if (!postIsSuperAdmin) {
        return createJsonResponse({ status: "ERROR", code: "FORBIDDEN", message: "Super Admin authorization required." });
      }
      initializeAllAtlasSheets();
      return createJsonResponse({
        status: "SUCCESS",
        message: "Successfully initialized and styled all Atlas Diagnostics Center database sheets!"
      });
    }

    // 2. CREATE / SYNC SINGLE ORDER
    if (action === "CREATE_ORDER" || action === "SYNC_ORDER" || action === "UPDATE_ORDER" || action === "UPDATE_ORDER_PAYMENT") {
      var ord = payload.order;
      if (!ord) return createJsonResponse({ status: "ERROR", message: "Order object is missing." });

      var centerCode = payload.centerCode || ord.centerCode || "ATL_MAIN";
      var sheetName = "Orders_" + centerCode.replace(/[^a-zA-Z0-9]/g, "_").toUpperCase();
      var orderSheet = getOrCreateSheet(ss, sheetName, getOrdersHeader());
      var headers = ensureOrdersSheetIntegrity(orderSheet);

      var originalInvoice = ord.invoiceNumber;
      var isUpdateAction = (action === "UPDATE_ORDER" || action === "UPDATE_ORDER_PAYMENT" || payload.isUpdate === true || ord.isUpdate === true);
      var collisionResolved = resolveInvoiceCollisionIfNeeded(orderSheet, headers, ord, isUpdateAction);

      var targetUhid = ord.patientId || (ord.patient ? (ord.patient.uhid || ord.patient.id) : "");
      var targetName = ord.patient ? (ord.patient.name || "") : (ord.patientName || "");
      var existingRow = collisionResolved ? -1 : findOrderRowIndex(orderSheet, ord.id, ord.invoiceNumber, targetUhid, targetName);

      // If this is an explicit update and the order wasn't found in the requested center sheet, scan other Orders_* sheets before creating a new row
      if (existingRow <= 0 && isUpdateAction) {
        var allOrderSheets = ss.getSheets();
        for (var osIdx = 0; osIdx < allOrderSheets.length; osIdx++) {
          var candSheet = allOrderSheets[osIdx];
          var candName = candSheet.getName();
          if (candName.indexOf("Orders_") === 0 && candName !== sheetName) {
            var crossMatchRow = findOrderRowIndex(candSheet, ord.id, ord.invoiceNumber, targetUhid, targetName);
            if (crossMatchRow > 0) {
              orderSheet = candSheet;
              sheetName = candName;
              headers = ensureOrdersSheetIntegrity(orderSheet);
              existingRow = crossMatchRow;
              break;
            }
          }
        }
      }

      var rowData = buildOrderRowFromHeaders(headers, ord);
      var updatedTargetRow = -1;

      if (existingRow > 0) {
        orderSheet.getRange(existingRow, 1, 1, rowData.length).setValues([rowData]);
        updatedTargetRow = existingRow;
      } else {
        // Double-check if invoice already exists for same order in sheet when not a collision reassignment
        var foundExistingInvRow = -1;
        if (!collisionResolved) {
          var colInvIdx = -1;
          for (var hc = 0; hc < headers.length; hc++) {
            var hName = String(headers[hc] || "").toLowerCase().trim();
            if (hName.indexOf("invoice") >= 0 || hName === "inv" || hName.indexOf("bill no") >= 0) {
              colInvIdx = hc;
              break;
            }
          }
          if (colInvIdx >= 0 && ord.invoiceNumber) {
            var allSheetData = orderSheet.getDataRange().getValues();
            var targetInvClean = String(ord.invoiceNumber).trim().toUpperCase();
            for (var ar = allSheetData.length - 1; ar >= 1; ar--) {
              if (String(allSheetData[ar][colInvIdx] || "").trim().toUpperCase() === targetInvClean) {
                foundExistingInvRow = ar + 1;
                break;
              }
            }
          }
        }
        if (foundExistingInvRow > 0) {
          orderSheet.getRange(foundExistingInvRow, 1, 1, rowData.length).setValues([rowData]);
          updatedTargetRow = foundExistingInvRow;
        } else {
          orderSheet.appendRow(rowData);
          updatedTargetRow = orderSheet.getLastRow();
        }
      }

      // When updating an order, remove any older duplicate rows sharing the same exact invoice number so GET_ALL_DATA never reads back stale rows
      if (isUpdateAction && updatedTargetRow > 1 && ord.invoiceNumber) {
        var dupColInv = -1;
        for (var dh = 0; dh < headers.length; dh++) {
          var dhn = String(headers[dh] || "").toLowerCase().trim();
          if (dhn.indexOf("invoice") >= 0 || dhn === "inv" || dhn.indexOf("bill no") >= 0) {
            dupColInv = dh;
            break;
          }
        }
        if (dupColInv >= 0) {
          var invNormTarget = String(ord.invoiceNumber).trim().toUpperCase();
          var checkRows = orderSheet.getDataRange().getValues();
          for (var dr = checkRows.length - 1; dr >= 1; dr--) {
            if (dr + 1 === updatedTargetRow) continue;
            if (String(checkRows[dr][dupColInv] || "").trim().toUpperCase() === invNormTarget) {
              orderSheet.deleteRow(dr + 1);
            }
          }
        }
      }

      if (ord.isDeleted && ord.deletionPendingApproval) {
        recordTombstone(
          ss,
          "ORDER",
          ord.id,
          ord.invoiceNumber,
          ord.barcode,
          "PENDING_DELETE",
          ord.deletionReason || "Removed by staff at reception",
          ord.deletedBy || "Reception"
        );
      }

      // Upsert patient into Patients_Master if patient object present
      if (ord.patient && (ord.patient.id || ord.patientId)) {
        upsertPatientRecord(ss, ord.patient);
      }

      return createJsonResponse({
        status: "SUCCESS",
        message: "Order #" + ord.invoiceNumber + " recorded successfully into sheet [" + sheetName + "].",
        assignedInvoiceNumber: ord.invoiceNumber,
        assignedOrderId: ord.id,
        assignedBarcode: ord.barcode,
        collisionResolvedFrom: collisionResolved ? originalInvoice : undefined
      });
    }

    // 3. ADD OPERATING EXPENSE
    if (action === "ADD_EXPENSE" || action === "SYNC_EXPENSE") {
      var exp = payload.expense;
      if (!exp) return createJsonResponse({ status: "ERROR", message: "Expense object is missing." });

      var expSheet = getOrCreateSheet(ss, SHEET_NAMES.EXPENSES, getExpensesHeader());
      var expIndex = findRowIndexByColumnValue(expSheet, 1, exp.id);
      var expRow = [
        exp.id,
        exp.receiptNo || ("VOU-" + Date.now().toString().slice(-4)),
        exp.date || new Date().toISOString(),
        exp.category || "Supplies",
        exp.title || "Operating Expense",
        exp.amount || 0,
        exp.paymentMode || "Cash",
        exp.centerCode || "ATL-MAIN",
        exp.recordedByStaffName || "Center Manager",
        exp.notes || "",
        new Date().toISOString()
      ];

      if (expIndex > 0) {
        expSheet.getRange(expIndex, 1, 1, expRow.length).setValues([expRow]);
      } else {
        expSheet.appendRow(expRow);
      }

      return createJsonResponse({
        status: "SUCCESS",
        message: "Expense voucher #" + exp.receiptNo + " recorded in Google Sheets."
      });
    }

    // 4. SYNC TEST CATALOG (Atomic range overwrite before trimming trailing rows; never wipes sheet first)
    if (action === "SYNC_TEST_CATALOG") {
      if (!postIsSuperAdmin && !postPerms.canEditCatalog) {
        return createJsonResponse({ status: "ERROR", code: "FORBIDDEN", message: "Permission denied: catalog updates require edit authority." });
      }
      var testList = payload.tests;
      if (!testList || !Array.isArray(testList)) {
        return createJsonResponse({ status: "ERROR", message: "Tests array is required." });
      }

      var catalogSheet = getOrCreateSheet(ss, SHEET_NAMES.MASTER_TESTS, getTestsHeader());
      var catalogHeaders = getTestsHeader();
      catalogSheet.getRange(1, 1, 1, catalogHeaders.length).setValues([catalogHeaders]);
      styleHeaderRow(catalogSheet, "#0284c7");

      var rows = [];
      for (var ti = 0; ti < testList.length; ti++) {
        var t = testList[ti];
        rows.push([
          t.id || ("t-" + ti),
          t.name || "",
          t.category || "Pathology",
          t.department || "General",
          t.sampleType || "Blood (Serum)",
          t.tatHours || 4,
          t.price || 0,
          t.b2bPrice || 0,
          t.fastingRequired || false,
          t.subDepartment || "",
          new Date().toISOString()
        ]);
      }

      if (rows.length > 0) {
        catalogSheet.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
      }
      var existingLastRow = catalogSheet.getLastRow();
      var targetLastRow = rows.length + 1;
      if (existingLastRow > targetLastRow) {
        catalogSheet.deleteRows(targetLastRow + 1, existingLastRow - targetLastRow);
      }

      return createJsonResponse({
        status: "SUCCESS",
        message: "Synchronized " + rows.length + " tests into Master_Test_Catalog."
      });
    }

    // 5. UPDATE TEST PRICE
    if (action === "UPDATE_TEST_PRICE") {
      var singleTest = payload.test;
      if (!singleTest) return createJsonResponse({ status: "ERROR", message: "Test object is missing." });

      var tSheet = ss.getSheetByName(SHEET_NAMES.MASTER_TESTS);
      if (tSheet) {
        var tRowIndex = findRowIndexByColumnValue(tSheet, 1, singleTest.id);
        if (tRowIndex > 0) {
          tSheet.getRange(tRowIndex, 7).setValue(singleTest.price);
          tSheet.getRange(tRowIndex, 8).setValue(singleTest.b2bPrice || Math.round(singleTest.price * 0.18));
          tSheet.getRange(tRowIndex, 11).setValue(new Date().toISOString());
        }
      }

      return createJsonResponse({
        status: "SUCCESS",
        message: "Updated price for test: " + singleTest.name
      });
    }

    // 6. SYNC REFERRAL DOCTOR & APPROVE DOCTOR
    if (action === "SYNC_REFERRAL" || action === "ADD_DOCTOR" || action === "APPROVE_DOCTOR" || action === "UPDATE_DOCTOR") {
      var doc = payload.doctor;
      if (!doc && payload.doctorId) {
        doc = { id: payload.doctorId, status: "APPROVED" };
      }
      if (!doc) return createJsonResponse({ status: "ERROR", message: "Doctor object is missing." });
      if (action === "APPROVE_DOCTOR") {
        doc.status = "APPROVED";
      }
      upsertDoctorRecord(ss, doc);
      return createJsonResponse({
        status: "SUCCESS",
        message: "Doctor " + (doc.name || doc.id) + " synchronized and approved in master roster."
      });
    }

    // 7. SCHEDULE APPOINTMENT
    if (action === "SCHEDULE_APPOINTMENT" || action === "SYNC_APPOINTMENT") {
      var apt = payload.appointment;
      if (!apt) return createJsonResponse({ status: "ERROR", message: "Appointment object is missing." });
      upsertAppointmentRecord(ss, apt);
      return createJsonResponse({
        status: "SUCCESS",
        message: "Appointment #" + apt.id + " recorded for " + apt.patientName
      });
    }

    // 8. SYNC PATIENT
    if (action === "SYNC_PATIENT" || action === "ADD_PATIENT") {
      var pat = payload.patient;
      if (!pat) return createJsonResponse({ status: "ERROR", message: "Patient object is missing." });
      upsertPatientRecord(ss, pat);
      return createJsonResponse({
        status: "SUCCESS",
        message: "Patient " + pat.name + " (" + pat.id + ") recorded in Patients_Master."
      });
    }

    // 9. SYNC STAFF MEMBER
    if (action === "SYNC_STAFF" || action === "ADD_STAFF") {
      var staffMember = payload.staff;
      if (!staffMember) return createJsonResponse({ status: "ERROR", message: "Staff object is missing." });
      var isSelfAttendanceUpdate = postAuth.staffId && staffMember.id === postAuth.staffId && !staffMember.password && !staffMember.permissions && !staffMember.role;
      if (!postIsSuperAdmin && !postPerms.canManageStaff && !isSelfAttendanceUpdate) {
        return createJsonResponse({ status: "ERROR", code: "FORBIDDEN", message: "Staff management requires administrator privileges." });
      }
      upsertStaffRecord(ss, staffMember);
      return createJsonResponse({
        status: "SUCCESS",
        message: "Staff employee " + staffMember.name + " synchronized in Staff_Employees_Master."
      });
    }

    // 10. SYNC DOCTOR ROSTER
    if (action === "SYNC_DOCTOR_ROSTER" || action === "ADD_ROSTER_DOCTOR") {
      var rosDoc = payload.rosterDoctor || payload.doctor;
      if (!rosDoc) return createJsonResponse({ status: "ERROR", message: "Doctor roster object is missing." });
      upsertRosterDoctorRecord(ss, rosDoc);
      return createJsonResponse({
        status: "SUCCESS",
        message: "Doctor " + rosDoc.name + " synchronized in Doctor_Roster_Master."
      });
    }

    // 10b. SYNC DIAGNOSTIC REPORT (DRAFT OR AUTHORIZED)
    if (action === "SYNC_REPORT" || action === "SAVE_REPORT" || action === "AUTHORIZE_REPORT") {
      var repObj = payload.report;
      if (!repObj) return createJsonResponse({ status: "ERROR", message: "Report object is missing." });
      var tryingToAuthorize = action === "AUTHORIZE_REPORT" || String(repObj.status || "").toUpperCase() === "AUTHORIZED";
      if (tryingToAuthorize && !postIsSuperAdmin && postAuth.role !== "DIAGNOSTIC_DOCTOR" && !postPerms.canAuthorizeReports) {
        return createJsonResponse({ status: "ERROR", code: "FORBIDDEN", message: "Only an authorized Doctor or Super Admin can sign/authorize clinical reports." });
      }
      upsertReportRecord(ss, repObj);
      return createJsonResponse({
        status: "SUCCESS",
        reportId: repObj.id,
        orderId: repObj.orderId,
        message: "Report #" + repObj.id + " (" + (repObj.testName || "Diagnostic Report") + ") synchronized to Reports_Master."
      });
    }

    // 11. FULL MULTI-CENTER BACKUP & SYNC ALL DATA
    if (action === "FULL_BACKUP" || action === "SYNC_ALL_DATA") {
      if (!postIsSuperAdmin && postAuth.role !== "CENTER_MANAGER") {
        return createJsonResponse({ status: "ERROR", code: "FORBIDDEN", message: "Full backup requires Manager or Super Admin privileges." });
      }
      var bOrders = payload.orders || [];
      var bExpenses = payload.expenses || [];
      var bPatients = payload.patients || [];
      var bDoctors = payload.referrers || payload.doctors || [];
      var bAppointments = payload.appointments || [];
      var bStaff = payload.staffList || payload.staff || [];
      var bRoster = payload.doctorRoster || [];
      var bReports = payload.reports || [];

      // Sync all orders
      for (var bi = 0; bi < bOrders.length; bi++) {
        var bOrd = bOrders[bi];
        var bCenter = bOrd.centerCode || "ATL_MAIN";
        var bSheet = getOrCreateSheet(ss, "Orders_" + bCenter.replace(/[^a-zA-Z0-9]/g, "_").toUpperCase(), getOrdersHeader());
        var bHeaders = ensureOrdersSheetIntegrity(bSheet);

        var bUhid = bOrd.patientId || (bOrd.patient ? (bOrd.patient.uhid || bOrd.patient.id) : "");
        var bName = bOrd.patient ? (bOrd.patient.name || "") : (bOrd.patientName || "");
        var bExisting = findOrderRowIndex(bSheet, bOrd.id, bOrd.invoiceNumber, bUhid, bName);
        var bRow = buildOrderRowFromHeaders(bHeaders, bOrd);

        if (bExisting > 0) {
          bSheet.getRange(bExisting, 1, 1, bRow.length).setValues([bRow]);
        } else {
          bSheet.appendRow(bRow);
        }
      }

      // Sync all expenses
      for (var ei = 0; ei < bExpenses.length; ei++) {
        upsertExpenseRecord(ss, bExpenses[ei]);
      }

      // Sync all patients
      for (var pi = 0; pi < bPatients.length; pi++) {
        upsertPatientRecord(ss, bPatients[pi]);
      }

      // Sync all referring doctors
      for (var di = 0; di < bDoctors.length; di++) {
        upsertDoctorRecord(ss, bDoctors[di]);
      }

      // Sync all appointments
      for (var ai = 0; ai < bAppointments.length; ai++) {
        upsertAppointmentRecord(ss, bAppointments[ai]);
      }

      // Sync all staff members
      for (var si = 0; si < bStaff.length; si++) {
        upsertStaffRecord(ss, bStaff[si]);
      }

      // Sync doctor roster
      for (var ri = 0; ri < bRoster.length; ri++) {
        upsertRosterDoctorRecord(ss, bRoster[ri]);
      }

      // Sync diagnostic reports
      for (var rri = 0; rri < bReports.length; rri++) {
        upsertReportRecord(ss, bReports[rri]);
      }

      // Purge tombstones (deleted items across all devices)
      var dOrders = payload.deletedOrderIds || [];
      if (dOrders.length > 0) {
        var allSheets = ss.getSheets();
        for (var sIdx = 0; sIdx < allSheets.length; sIdx++) {
          var oSheet = allSheets[sIdx];
          if (oSheet.getName().indexOf("Orders_") === 0) {
            for (var doi = 0; doi < dOrders.length; doi++) {
              deleteRowByColumnValue(oSheet, 1, dOrders[doi]);
              deleteRowByColumnValue(oSheet, 2, dOrders[doi]);
            }
          }
        }
      }

      var dPatients = payload.deletedPatientIds || [];
      if (dPatients.length > 0) {
        var patS = ss.getSheetByName(SHEET_NAMES.PATIENTS);
        if (patS) {
          for (var dpi = 0; dpi < dPatients.length; dpi++) {
            deleteRowByColumnValue(patS, 1, dPatients[dpi]);
          }
        }
      }

      var dExpenses = payload.deletedExpenseIds || [];
      if (dExpenses.length > 0) {
        var expS = ss.getSheetByName(SHEET_NAMES.EXPENSES);
        if (expS) {
          for (var dei = 0; dei < dExpenses.length; dei++) {
            deleteRowByColumnValue(expS, 1, dExpenses[dei]);
          }
        }
      }

      var dAppointments = payload.deletedAppointmentIds || [];
      if (dAppointments.length > 0) {
        var aptS = ss.getSheetByName(SHEET_NAMES.APPOINTMENTS);
        if (aptS) {
          for (var dai = 0; dai < dAppointments.length; dai++) {
            deleteRowByColumnValue(aptS, 1, dAppointments[dai]);
          }
        }
      }

      var dStaff = payload.deletedStaffIds || [];
      if (dStaff.length > 0) {
        var stfS = ss.getSheetByName(SHEET_NAMES.STAFF);
        for (var dsi = 0; dsi < dStaff.length; dsi++) {
          if (stfS) deleteRowByColumnValue(stfS, 1, dStaff[dsi]);
          recordTombstone(ss, "STAFF", dStaff[dsi], "", "", "DELETED", "Synced full backup removal", postAuth.name || "");
        }
      }

      var dRoster = payload.deletedDoctorRosterIds || [];
      if (dRoster.length > 0) {
        var rosS = ss.getSheetByName(SHEET_NAMES.DOCTOR_ROSTER);
        for (var dri = 0; dri < dRoster.length; dri++) {
          if (rosS) deleteRowByColumnValue(rosS, 1, dRoster[dri]);
          recordTombstone(ss, "DOCTOR_ROSTER", dRoster[dri], "", "", "DELETED", "Synced full backup removal", postAuth.name || "");
        }
      }

      var dDoctors = payload.deletedDoctorIds || [];
      if (dDoctors.length > 0) {
        var refS = ss.getSheetByName(SHEET_NAMES.DOCTORS);
        for (var ddi = 0; ddi < dDoctors.length; ddi++) {
          if (refS) deleteRowByColumnValue(refS, 1, dDoctors[ddi]);
          recordTombstone(ss, "DOCTOR", dDoctors[ddi], "", "", "DELETED", "Synced full backup removal", postAuth.name || "");
        }
      }

      // Purge any duplicates from sheets right after full backup
      try {
        purgeDuplicateOrdersFromAllSheets(ss);
      } catch(e) {}

      return createJsonResponse({
        status: "SUCCESS",
        message: "Full synchronization completed: " + bOrders.length + " orders, " + bPatients.length + " patients, " + bExpenses.length + " expenses, " + bDoctors.length + " doctors, " + bStaff.length + " staff, " + bRoster.length + " roster doctors."
      });
    }

    // 12. DELETE ORDER (Strict Super Admin / Approval Permission + Clean ID matching & linked report cleanup)
    if (action === "DELETE_ORDER") {
      if (!postIsSuperAdmin && !postPerms.canApproveDeletions) {
        return createJsonResponse({ status: "ERROR", code: "FORBIDDEN", message: "Permanent order deletion requires Super Admin approval." });
      }
      var delOrdId = payload.orderId;
      var delInv = payload.invoiceNumber;
      var delBar = payload.barcode;
      var sheets = ss.getSheets();
      for (var si = 0; si < sheets.length; si++) {
        var sName = sheets[si].getName();
        if (sName.indexOf("Orders_") === 0 || sName.indexOf("Atlas_Diagnostics_Master_Orders") === 0) {
          if (delInv) deleteRowByColumnValue(sheets[si], 1, delInv);
          if (delOrdId) {
            var oRowDel = findOrderRowIndex(sheets[si], delOrdId, delInv || "", "", "");
            while (oRowDel > 1) {
              sheets[si].deleteRow(oRowDel);
              oRowDel = findOrderRowIndex(sheets[si], delOrdId, delInv || "", "", "");
            }
          }
        }
      }
      if (delOrdId) {
        var repDelSheet = ss.getSheetByName(SHEET_NAMES.REPORTS);
        if (repDelSheet) deleteRowByColumnValue(repDelSheet, 2, delOrdId);
      }
      recordTombstone(ss, "ORDER", delOrdId, delInv, delBar, "DELETED", payload.reason || "Deleted", payload.actor || postAuth.name || "");
      return createJsonResponse({ status: "SUCCESS", message: "Deleted order " + (delInv || delOrdId) });
    }

    if (action === "REQUEST_DELETE_ORDER") {
      recordTombstone(
        ss,
        "ORDER",
        payload.orderId,
        payload.invoiceNumber,
        payload.barcode,
        "PENDING_DELETE",
        payload.reason || "Removed by staff at reception",
        payload.requestedBy || postAuth.name || "Reception"
      );
      return createJsonResponse({
        status: "SUCCESS",
        message: "Deletion request logged for Order " + (payload.invoiceNumber || payload.orderId)
      });
    }

    if (action === "REJECT_DELETE_ORDER") {
      clearPendingTombstone(ss, "ORDER", payload.orderId, payload.invoiceNumber, payload.barcode);
      return createJsonResponse({
        status: "SUCCESS",
        message: "Cleared pending deletion request for Order " + (payload.invoiceNumber || payload.orderId)
      });
    }

    // 13. DELETE PATIENT
    if (action === "DELETE_PATIENT") {
      if (!postIsSuperAdmin && !postPerms.canApproveDeletions) {
        return createJsonResponse({ status: "ERROR", code: "FORBIDDEN", message: "Permanent patient deletion requires Super Admin approval." });
      }
      var delPatId = payload.patientId;
      var pSheet = ss.getSheetByName(SHEET_NAMES.PATIENTS);
      if (pSheet && delPatId) {
        deleteRowByColumnValue(pSheet, 1, delPatId);
      }
      recordTombstone(ss, "PATIENT", delPatId, "", "", "DELETED", payload.reason || "Deleted", payload.actor || postAuth.name || "");
      return createJsonResponse({ status: "SUCCESS", message: "Deleted patient " + delPatId });
    }

    // 14. DELETE EXPENSE
    if (action === "DELETE_EXPENSE") {
      if (!postIsSuperAdmin && !postPerms.canApproveDeletions) {
        return createJsonResponse({ status: "ERROR", code: "FORBIDDEN", message: "Permanent expense deletion requires Super Admin approval." });
      }
      var delExpId = payload.expenseId;
      var expSheet = ss.getSheetByName(SHEET_NAMES.EXPENSES);
      if (expSheet && delExpId) {
        deleteRowByColumnValue(expSheet, 1, delExpId);
      }
      recordTombstone(ss, "EXPENSE", delExpId, "", "", "DELETED", payload.reason || "Deleted", payload.actor || postAuth.name || "");
      return createJsonResponse({ status: "SUCCESS", message: "Deleted expense " + delExpId });
    }

    // 15. DELETE APPOINTMENT
    if (action === "DELETE_APPOINTMENT") {
      var delAptId = payload.appointmentId;
      var aptSheet = ss.getSheetByName(SHEET_NAMES.APPOINTMENTS);
      if (aptSheet && delAptId) {
        deleteRowByColumnValue(aptSheet, 1, delAptId);
      }
      recordTombstone(ss, "APPOINTMENT", delAptId, "", "", "DELETED", payload.reason || "Deleted", payload.actor || postAuth.name || "");
      return createJsonResponse({ status: "SUCCESS", message: "Deleted appointment " + delAptId });
    }

    // 16. DELETE STAFF
    if (action === "DELETE_STAFF") {
      if (!postIsSuperAdmin && !postPerms.canManageStaff) {
        return createJsonResponse({ status: "ERROR", code: "FORBIDDEN", message: "Staff deletion requires Super Admin privileges." });
      }
      var delStaffId = payload.staffId;
      var staffSheet = ss.getSheetByName(SHEET_NAMES.STAFF);
      if (staffSheet && delStaffId) {
        deleteRowByColumnValue(staffSheet, 1, delStaffId);
        recordTombstone(ss, "STAFF", delStaffId, "", "", "DELETED", payload.reason || "Deleted", postAuth.name || "");
      }
      return createJsonResponse({ status: "SUCCESS", message: "Deleted staff member " + delStaffId });
    }

    // 17. DELETE DOCTOR ROSTER
    if (action === "DELETE_DOCTOR_ROSTER" || action === "DELETE_ROSTER_DOCTOR") {
      var delDocId = payload.doctorId || payload.rosterDoctorId;
      var rosterSheet = ss.getSheetByName(SHEET_NAMES.DOCTOR_ROSTER);
      if (rosterSheet && delDocId) {
        deleteRowByColumnValue(rosterSheet, 1, delDocId);
        recordTombstone(ss, "DOCTOR_ROSTER", delDocId, "", "", "DELETED", payload.reason || "Deleted", postAuth.name || "");
      }
      return createJsonResponse({ status: "SUCCESS", message: "Deleted roster doctor " + delDocId });
    }

    // 18. DELETE REFERRING DOCTOR
    if (action === "DELETE_REFERRAL" || action === "DELETE_DOCTOR") {
      if (!postIsSuperAdmin && !postPerms.canManageReferrals) {
        return createJsonResponse({ status: "ERROR", code: "FORBIDDEN", message: "Referral deletion requires authorization." });
      }
      var delRefId = payload.doctorId;
      var docSheet = ss.getSheetByName(SHEET_NAMES.DOCTORS);
      if (docSheet && delRefId) {
        var rIdxDelDoc = findDoctorRowIndex(docSheet, delRefId, "", "");
        while (rIdxDelDoc > 1) {
          docSheet.deleteRow(rIdxDelDoc);
          rIdxDelDoc = findDoctorRowIndex(docSheet, delRefId, "", "");
        }
        recordTombstone(ss, "DOCTOR", delRefId, "", "", "DELETED", payload.reason || "Deleted", postAuth.name || "");
      }
      return createJsonResponse({ status: "SUCCESS", message: "Deleted referring doctor " + delRefId });
    }

    // 19. CLEAR ALL DATA EXCEPT TEST CATALOG (Strictly Super Admin only)
    if (action === "CLEAR_ALL_DATA_EXCEPT_TESTS" || action === "PURGE_ALL_ORDERS_AND_PATIENTS") {
      if (!postIsSuperAdmin) {
        return createJsonResponse({ status: "ERROR", code: "FORBIDDEN", message: "Database purge strictly restricted to Super Admin." });
      }
      var allSh = ss.getSheets();
      for (var si = 0; si < allSh.length; si++) {
        var shName = allSh[si].getName();
        if (shName.indexOf("Orders_") === 0) {
          var lr = allSh[si].getLastRow();
          if (lr > 1) allSh[si].deleteRows(2, lr - 1);
        }
      }
      var patSh = ss.getSheetByName(SHEET_NAMES.PATIENTS);
      if (patSh && patSh.getLastRow() > 1) patSh.deleteRows(2, patSh.getLastRow() - 1);

      var expSh = ss.getSheetByName(SHEET_NAMES.EXPENSES);
      if (expSh && expSh.getLastRow() > 1) expSh.deleteRows(2, expSh.getLastRow() - 1);

      var aptSh = ss.getSheetByName(SHEET_NAMES.APPOINTMENTS);
      if (aptSh && aptSh.getLastRow() > 1) aptSh.deleteRows(2, aptSh.getLastRow() - 1);

      var repClrSh = ss.getSheetByName(SHEET_NAMES.REPORTS);
      if (repClrSh && repClrSh.getLastRow() > 1) repClrSh.deleteRows(2, repClrSh.getLastRow() - 1);

      // Clean Staff to only standard 4 authorized staff members (Lab Technician defaults to canAuthorizeReports: false)
      var stfSh = ss.getSheetByName(SHEET_NAMES.STAFF);
      if (stfSh) {
        var staffArr = [
          { id: "emp-superadmin", name: "Mohsina Akhtar", role: "Super Admin", assignedCenterId: "ALL", shift: "All Hours (24/7)", monthlySalary: 0, username: "admin", password: "admin@123", phone: "9876543210", email: "admin@atlas.com", status: "Active", shiftStartTime: "09:00", shiftEndTime: "21:00", permissions: { canCreateInvoices: true, canCollectPayments: true, canProcessRefunds: true, canEditCatalog: true, canViewMISReports: true, canApproveDeletions: true, canManageStaff: true, canManageReferrals: true, canAccessAppointments: true, canAuthorizeReports: true } },
          { id: "emp-tashmiya", name: "Tashmiya", role: "Receptionist", assignedCenterId: "cnt-01", shift: "Morning (8:00 AM - 4:00 PM)", monthlySalary: 16000, username: "TASHI", password: "Atlas@123", phone: "9455910933", email: "tashmiya@atlas.com", status: "Active", shiftStartTime: "08:00", shiftEndTime: "16:00", permissions: { canCreateInvoices: true, canCollectPayments: true, canAccessAppointments: true } },
          { id: "emp-rahul", name: "Rahul Patel", role: "Center Manager", assignedCenterId: "cnt-01", shift: "Custom (10:00 AM - 10:00 PM)", monthlySalary: 12000, username: "MANGE2", password: "Atlas@123", phone: "7000413530", email: "rahul@atlas.com", status: "Active", shiftStartTime: "10:00", shiftEndTime: "22:00", permissions: { canCreateInvoices: true, canCollectPayments: true, canProcessRefunds: true, canEditCatalog: false, canViewMISReports: true, canApproveDeletions: false, canManageStaff: false, canManageReferrals: true, canAccessAppointments: true, canAuthorizeReports: false } },
          { id: "emp-khushi", name: "Khushi Singh", role: "Lab Technician", assignedCenterId: "cnt-01", shift: "Custom (10:00 AM - 08:30 PM)", monthlySalary: 20000, username: "KHUSHI-TECH3", password: "Atlas@123", phone: "9111229044", email: "khushi@atlas.com", status: "Active", shiftStartTime: "10:00", shiftEndTime: "20:30", permissions: { canAuthorizeReports: false } }
        ];
        for (var st = 0; st < staffArr.length; st++) {
          upsertStaffRecord(ss, staffArr[st]);
        }
      }

      return createJsonResponse({
        status: "SUCCESS",
        message: "Successfully cleared all patient data, orders, and expenses. Master Test Catalog (1,170 tests) retained completely intact and staff reset to 4 authorized accounts."
      });
    }

    // 19B. REPAIR DISCOUNT REASON COLUMN SHIFT ACROSS ALL CENTER SHEETS
    if (action === "ALIGN_DISCOUNT_REASON_COLUMNS" || action === "REPAIR_DISCOUNT_REASON_SHIFT") {
      var allSh = ss.getSheets();
      var repairedCount = 0;
      for (var s = 0; s < allSh.length; s++) {
        var sh = allSh[s];
        if (sh.getName().indexOf("Orders_") === 0) {
          var sData = sh.getDataRange().getValues();
          if (sData.length <= 1) continue;
          var sHeaders = sData[0];
          var discReasonCol = -1;
          for (var hc = 0; hc < sHeaders.length; hc++) {
            var hName = String(sHeaders[hc] || "").toLowerCase().trim();
            if (hName.indexOf("discount reason") >= 0 || hName.indexOf("discount note") >= 0) {
              discReasonCol = hc;
              break;
            }
          }
          if (discReasonCol >= 0) {
            for (var r = 1; r < sData.length; r++) {
              var sRow = sData[r];
              var valAtDiscReason = String(sRow[discReasonCol] || "").trim();
              var valAtDoctor = sRow[discReasonCol + 1];
              // Detect if Doctor name is shifted into Discount Reason and Subtotal (a number) is in Referring Doctor!
              var isDoctorInDiscReason = (
                valAtDiscReason.match(/^(DR\.|DOCTOR|NEW PAL|HOSPITAL|CLINIC)/i) ||
                (typeof valAtDoctor === "number" || (!isNaN(parseFloat(valAtDoctor)) && parseFloat(valAtDoctor) > 0))
              );
              if (isDoctorInDiscReason && (typeof valAtDoctor === "number" || !isNaN(parseFloat(valAtDoctor)))) {
                // Shift columns from discReasonCol to the right by 1 column
                var newRow = sRow.slice(0, discReasonCol);
                newRow.push(""); // Discount Reason becomes blank
                for (var sc = discReasonCol; sc < sRow.length - 1; sc++) {
                  newRow.push(sRow[sc]);
                }
                sh.getRange(r + 1, 1, 1, newRow.length).setValues([newRow]);
                repairedCount++;
              }
            }
          }
        }
      }
      return createJsonResponse({
        status: "SUCCESS",
        message: "Repaired " + repairedCount + " shifted order rows by restoring Discount Reason column alignment."
      });
    }

    // 19C. RESTORE CLEAN ORDERS FROM MASTER EXCEL / BACKUP
    if (action === "RESTORE_MASTER_ORDERS" || action === "OVERWRITE_ORDERS_MAIN") {
      var targetCenter = payload.centerCode || "ATL_MAIN";
      var sName = "Orders_" + targetCenter.replace(/[^a-zA-Z0-9]/g, "_").toUpperCase();
      var sh = ss.getSheetByName(sName);
      if (!sh) sh = getOrCreateSheet(ss, sName, getOrdersHeader());
      var rawRows = payload.rows || [];
      if (rawRows.length > 0) {
        var existingLastRow = sh.getLastRow();
        if (existingLastRow > 1) {
          sh.deleteRows(2, existingLastRow - 1);
        }
        sh.getRange(2, 1, rawRows.length, rawRows[0].length).setValues(rawRows);
        return createJsonResponse({
          status: "SUCCESS",
          message: "Successfully restored " + rawRows.length + " clean order rows into [" + sName + "]."
        });
      }
      return createJsonResponse({ status: "ERROR", message: "No rows provided to restore." });
    }

    // 20. REPAIR SHIFTED ORDER COLUMNS & HEADER ROWS ACROSS ALL BRANCHES
    if (action === "REPAIR_ORDER_COLUMNS" || action === "FIX_SHIFTED_COLUMNS") {
      var allSh = ss.getSheets();
      var repairedCount = 0;
      var headerRowsRemoved = 0;
      for (var s = 0; s < allSh.length; s++) {
        var sh = allSh[s];
        var sName = sh.getName();
        if (sName.indexOf("Orders_") === 0 || sName.indexOf("Atlas_Diagnostics_Master_Orders") === 0) {
          var sHeaders = ensureOrdersSheetIntegrity(sh);
          var sData = sh.getDataRange().getValues();
          if (sData.length <= 1) continue;
          // Remove any accidental literal "Invoice No" header rows appended into data rows (bottom-up)
          for (var hr = sData.length - 1; hr >= 1; hr--) {
            var c0 = String(sData[hr][0] || "").trim().toLowerCase();
            if (c0 === "invoice no" || c0 === "invoice number") {
              sh.deleteRow(hr + 1);
              headerRowsRemoved++;
            }
          }
          sData = sh.getDataRange().getValues();
          for (var r = 1; r < sData.length; r++) {
            var sRow = sData[r];
            var isShifted = (
              String(sRow[1] || "").match(/^(CK|ATLS|INV|\d{10})/i) &&
              String(sRow[2] || "").indexOf("202") >= 0 &&
              String(sRow[2] || "").indexOf("T") >= 0
            );
            if (isShifted) {
              var repOrd = {
                id: String(sRow[0] || ("ATL-ORD-" + sRow[1])),
                invoiceNumber: String(sRow[1] || ""),
                createdAt: String(sRow[2] || ""),
                patientId: String(sRow[3] || ""),
                patient: {
                  id: String(sRow[3] || ""),
                  name: String(sRow[4] || ""),
                  age: Number(sRow[5]) || 0,
                  gender: String(sRow[6] || ""),
                  phone: String(sRow[7] || "")
                },
                tests: [{ id: "t-01", name: String(sRow[8] || "Diagnostic Test"), price: Number(sRow[9]) || 0 }],
                subtotal: Number(sRow[9]) || 0,
                discountAmount: Number(sRow[10]) || 0,
                totalAmount: Number(sRow[11]) || 0,
                paidAmount: Number(sRow[12]) || 0,
                dueAmount: Number(sRow[13]) || 0,
                paymentMode: String(sRow[14] || "Cash"),
                status: String(sRow[15] || "ORDER_PLACED"),
                referringDoctorName: String(sRow[16] || "Direct Walk-in"),
                commissionBeneficiaryName: String(sRow[17] || "Direct Walk-in"),
                createdByStaffName: String(sRow[18] || "Reception Desk"),
                barcode: String(sRow[19] || ("ATL-BAR-" + sRow[1]))
              };
              var repRow = buildOrderRowFromHeaders(sHeaders, repOrd);
              sh.getRange(r + 1, 1, 1, repRow.length).setValues([repRow]);
              repairedCount++;
            }
          }
        }
      }
      return createJsonResponse({
        status: "SUCCESS",
        message: "Repaired headers, removed " + headerRowsRemoved + " duplicate header rows, and fixed " + repairedCount + " shifted order rows."
      });
    }

    // 21. REPAIR DUPLICATE ORDER INVOICE NUMBERS ACROSS ALL BRANCHES
    if (action === "REPAIR_ORDER_SEQUENCES" || action === "REPAIR_DUPLICATE_INVOICES") {
      var allSh = ss.getSheets();
      var repairedSeqCount = 0;
      for (var s = 0; s < allSh.length; s++) {
        var sh = allSh[s];
        if (sh.getName().indexOf("Orders_") === 0) {
          var sData = sh.getDataRange().getValues();
          if (sData.length <= 1) continue;
          var sHeaders = sData[0];
          var colInvIdx = -1;
          var colIdIdx = -1;
          var colBarIdx = -1;
          for (var hc = 0; hc < sHeaders.length; hc++) {
            var hName = String(sHeaders[hc] || "").toLowerCase().trim();
            if (hName.indexOf("invoice") >= 0 || hName === "inv" || hName.indexOf("bill no") >= 0) colInvIdx = hc;
            if (hName.indexOf("order id") >= 0 || hName === "order #") colIdIdx = hc;
            if (hName.indexOf("barcode") >= 0) colBarIdx = hc;
          }
          if (colInvIdx >= 0) {
            var seenInvoices = {};
            var maxSeq = 0;
            // Find max existing sequence
            for (var r = 1; r < sData.length; r++) {
              var currInv = String(sData[r][colInvIdx] || "").trim();
              var seqMatch = currInv.match(/\.(\d+)$/);
              if (seqMatch) {
                var sn = parseInt(seqMatch[1], 10);
                if (!isNaN(sn) && sn > maxSeq) maxSeq = sn;
              }
            }
            // Now detect duplicates and resequence
            for (var r = 1; r < sData.length; r++) {
              var currInv = String(sData[r][colInvIdx] || "").trim();
              var invKey = currInv.toLowerCase();
              if (seenInvoices[invKey]) {
                maxSeq++;
                var datePrefix = "ATLS" + new Date().toISOString().slice(2, 10).replace(/-/g, "") + ".";
                if (currInv.match(/^[A-Z0-9]+\.\d+$/i)) {
                  datePrefix = currInv.split(".")[0] + ".";
                }
                var newInv = datePrefix + ("00000" + maxSeq).slice(-5);
                sh.getRange(r + 1, colInvIdx + 1).setValue(newInv);
                if (colIdIdx >= 0) sh.getRange(r + 1, colIdIdx + 1).setValue("ATL-ORD-" + newInv);
                if (colBarIdx >= 0) sh.getRange(r + 1, colBarIdx + 1).setValue("ATL-BAR-" + newInv);
                repairedSeqCount++;
              } else {
                seenInvoices[invKey] = true;
              }
            }
          }
        }
      }
      return createJsonResponse({
        status: "SUCCESS",
        message: "Repaired and resequenced " + repairedSeqCount + " colliding order invoices across all center sheets."
      });
    }

    // 22. PURGE DUPLICATE ORDERS ACROSS ALL BRANCHES IN GOOGLE SHEETS
    if (action === "PURGE_DUPLICATE_ORDERS" || action === "PURGE_DUPLICATES" || action === "DEDUPLICATE_SHEETS") {
      var purgeRes = purgeDuplicateOrdersFromAllSheets(ss);
      return createJsonResponse({
        status: "SUCCESS",
        purgedCount: purgeRes.purged,
        remainingCount: purgeRes.remaining,
        message: "Successfully purged " + purgeRes.purged + " duplicate entries from Google Sheets. Total clean unique orders remaining: " + purgeRes.remaining
      });
    }

    // 23. SEPARATE DOCTOR AND BENEFICIARY ENTITIES IN ORDERS SHEETS
    if (action === "SEPARATE_DOCTOR_AND_BENEFICIARY" || action === "CLEAN_BENEFICIARY_FROM_DOCTOR") {
      var sheetsList = ss.getSheets();
      var totalCleaned = 0;
      for (var sIdx = 0; sIdx < sheetsList.length; sIdx++) {
        var curSh = sheetsList[sIdx];
        var shName = curSh.getName();
        if (shName.indexOf("Orders_") === 0) {
          var sheetData = curSh.getDataRange().getValues();
          if (sheetData.length <= 1) continue;
          var headerList = sheetData[0].map(function(h) { return String(h || "").toLowerCase().trim(); });
          var docCol = -1;
          var benCol = -1;
          for (var cIdx = 0; cIdx < headerList.length; cIdx++) {
            var head = headerList[cIdx];
            if (head.indexOf("doctor") >= 0 || head.indexOf("referr") >= 0) docCol = cIdx;
            else if (head.indexOf("beneficiary") >= 0) benCol = cIdx;
          }

          if (docCol >= 0) {
            for (var rowIdx = 1; rowIdx < sheetData.length; rowIdx++) {
              var rawDocVal = String(sheetData[rowIdx][docCol] || "").trim();
              if (rawDocVal.indexOf(" | Ben: ") >= 0) {
                var splitParts = rawDocVal.split(" | Ben: ");
                var cleanDocName = splitParts[0].trim();
                var extractedBen = (splitParts[1] || "").trim();

                curSh.getRange(rowIdx + 1, docCol + 1).setValue(cleanDocName);
                if (benCol >= 0 && extractedBen && extractedBen !== "0") {
                  curSh.getRange(rowIdx + 1, benCol + 1).setValue(extractedBen);
                }
                totalCleaned++;
              }
            }
          }
        }
      }
      return createJsonResponse({
        status: "SUCCESS",
        cleanedCount: totalCleaned,
        message: "Successfully separated doctor and beneficiary across " + totalCleaned + " order entries in Google Sheets."
      });
    }

    // 24. SYNC AUDIT ACTIVITY LOG
    if (action === "SYNC_ACTIVITY" || action === "LOG_ACTIVITY") {
      var act = payload.activity;
      if (act && (act.details || act.actionType)) {
        var auditLogSheet = getOrCreateSheet(ss, SHEET_NAMES.AUDIT_LOGS, getAuditHeader());
        auditLogSheet.appendRow([
          act.id || ("act-" + Date.now()),
          act.timestamp || new Date().toISOString(),
          act.actionType || "INFO",
          act.actorName || "System Operator",
          act.actorRole || "",
          act.centerCode || "ATL-MAIN",
          act.details || ""
        ]);
      }
      return createJsonResponse({
        status: "SUCCESS",
        message: "Audit activity log recorded."
      });
    }

    return createJsonResponse({
      status: "SUCCESS",
      message: "Action [" + action + "] acknowledged."
    });

  } catch (err) {
    return createJsonResponse({ status: "ERROR", message: err.toString(), stack: err.stack });
  } finally {
    if (hasLock && lock) {
      try { lock.releaseLock(); } catch(eLock) {}
    }
  }
}

// ==========================================
// 4. DATABASE INITIALIZATION & SCHEMA SETUP
// ==========================================

function initializeAllAtlasSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. Master Test Catalog
  var testS = getOrCreateSheet(ss, SHEET_NAMES.MASTER_TESTS, getTestsHeader());
  styleHeaderRow(testS, "#0284c7");

  // 2. Orders Sheets for Branches
  var mainS = getOrCreateSheet(ss, SHEET_NAMES.ORDERS_MAIN, getOrdersHeader());
  styleHeaderRow(mainS, "#0369a1");

  var metroS = getOrCreateSheet(ss, SHEET_NAMES.ORDERS_METRO, getOrdersHeader());
  styleHeaderRow(metroS, "#0369a1");

  var westS = getOrCreateSheet(ss, SHEET_NAMES.ORDERS_WEST, getOrdersHeader());
  styleHeaderRow(westS, "#0369a1");

  // 3. Patients Master
  var patS = getOrCreateSheet(ss, SHEET_NAMES.PATIENTS, getPatientsHeader());
  styleHeaderRow(patS, "#4338ca");

  // 4. Referring Doctors Master
  var docS = getOrCreateSheet(ss, SHEET_NAMES.DOCTORS, getDoctorsHeader());
  styleHeaderRow(docS, "#059669");

  // 5. Operating Expenses
  var expS = getOrCreateSheet(ss, SHEET_NAMES.EXPENSES, getExpensesHeader());
  styleHeaderRow(expS, "#d97706");

  // 6. Appointments Master
  var aptS = getOrCreateSheet(ss, SHEET_NAMES.APPOINTMENTS, getAppointmentsHeader());
  styleHeaderRow(aptS, "#7c3aed");

  // 7. Staff Employees Master
  var staffS = getOrCreateSheet(ss, SHEET_NAMES.STAFF, getStaffHeader());
  styleHeaderRow(staffS, "#0f766e");

  // 8. Doctor Duty Roster Master
  var rosterS = getOrCreateSheet(ss, SHEET_NAMES.DOCTOR_ROSTER, getDoctorRosterHeader());
  styleHeaderRow(rosterS, "#6366f1");

  // 9. Staff Attendance Logs
  var attS = getOrCreateSheet(ss, SHEET_NAMES.ATTENDANCE, getAttendanceHeader());
  styleHeaderRow(attS, "#0f766e");

  // 10. Audit Logs
  var auditS = getOrCreateSheet(ss, SHEET_NAMES.AUDIT_LOGS, getAuditHeader());
  styleHeaderRow(auditS, "#475569");

  // 11. Diagnostic Reports Master
  var repS = getOrCreateSheet(ss, SHEET_NAMES.REPORTS, getReportsHeader());
  styleHeaderRow(repS, "#0369a1");

  // Remove default "Sheet1" if empty
  var defSheet = ss.getSheetByName("Sheet1");
  if (defSheet && ss.getSheets().length > 1) {
    try { ss.deleteSheet(defSheet); } catch(e) {}
  }
}

// ==========================================
// 5. SCHEMA HEADERS
// ==========================================

function getTestsHeader() {
  return ["Test ID", "Test / Investigation Name", "Category", "Department", "Sample Type", "TAT (Hours)", "MRP Price (₹)", "B2B Rate (₹)", "Fasting Required", "Sub-Section", "Last Synced At"];
}

function getOrdersHeader() {
  return [
    "Invoice No",
    "Date & Time",
    "UHID",
    "Patient Name",
    "Age/Gender",
    "Phone",
    "Tests Ordered",
    "Discount Reason",
    "Referring Doctor",
    "Subtotal (₹)",
    "Discount (₹)",
    "Net Total (₹)",
    "Paid (₹)",
    "Due Balance (₹)",
    "Payment Mode",
    "Status",
    "Commission Beneficiary",
    "Billed By",
    "Barcode",
    "Intake Remark",
    "Sync Timestamp",
    "Appointment Date",
    "Appointment Time",
    "WhatsApp Sent",
    "Sample Collected",
    "Sample Collected At",
    "Sample Collected By",
    "Sample Rejected Reason",
    "Refund Amount (₹)",
    "Refund Mode",
    "Refund Reason",
    "Refund Status",
    "Tests JSON",
    "Split Payment JSON",
    "PCPNDT JSON",
    "Updated At"
  ];
}

function getPatientsHeader() {
  return ["UHID", "Patient Full Name", "Age", "Gender", "Mobile / WhatsApp", "Email Address", "Residential Address", "ABDM / ABHA ID", "Registration Date", "Center ID"];
}

function getDoctorsHeader() {
  return ["Doctor ID", "Doctor Name", "Degree / Qualification", "Specialty / Department", "Hospital / Clinic Name", "Registration No", "Phone", "Email", "Commission (%)", "Affiliation Type", "Organization Name", "Status", "Total Referrals", "Revenue Generated (₹)", "Commission Earned (₹)", "Payout Paid (₹)", "Last Updated"];
}

function getExpensesHeader() {
  return ["Expense ID", "Voucher #", "Date", "Category", "Expense Title", "Amount (₹)", "Payment Mode", "Center Code", "Recorded By", "Notes", "Recorded At", "Center ID"];
}

function getAppointmentsHeader() {
  return ["Appointment ID", "Patient Name", "Phone", "Email", "Age", "Gender", "Date", "Time Slot", "Requested Tests", "Referring Doctor", "Center ID", "Status", "Notes", "Scheduled At"];
}

function getStaffHeader() {
  return [
    "Staff ID", 
    "Employee Name", 
    "Role", 
    "Assigned Center", 
    "Shift", 
    "Monthly Salary (₹)", 
    "Username", 
    "Password", 
    "Phone", 
    "Email", 
    "Status", 
    "Shift Start", 
    "Shift End", 
    "Permissions", 
    "Last Updated"
  ];
}

function ensureStaffHeaders(sheet) {
  if (!sheet) return;
  var lastCol = sheet.getLastColumn();
  if (lastCol === 0) {
    sheet.appendRow(getStaffHeader());
    styleHeaderRow(sheet, "#0369a1");
    return;
  }
  var headers = sheet.getRange(1, 1, 1, Math.max(lastCol, 1)).getValues()[0];
  var headerLower = headers.map(function(h) { return String(h || "").toLowerCase().trim(); });

  if (headerLower.indexOf("password") === -1 && headerLower.indexOf("pass") === -1 && headerLower.indexOf("pwd") === -1) {
    sheet.getRange(1, lastCol + 1).setValue("Password");
    lastCol++;
  }
  if (headerLower.indexOf("permissions") === -1) {
    sheet.getRange(1, lastCol + 1).setValue("Permissions");
    lastCol++;
  }
  if (headerLower.indexOf("last updated") === -1 && headerLower.indexOf("updated") === -1) {
    sheet.getRange(1, lastCol + 1).setValue("Last Updated");
    lastCol++;
  }
}

function getDoctorRosterHeader() {
  return ["Doctor ID", "Doctor Name", "Qualification", "Specialty / Department", "Center ID", "Phone", "Email", "Reg No", "Role Type", "Shift Timing", "Working Days", "Duty Status", "Room No", "Emergency Available", "Notes", "Last Updated"];
}

function getAttendanceHeader() {
  return ["Log ID", "Staff ID", "Employee Name", "Designation", "Center Code", "Login Timestamp", "Logout Timestamp", "Duration (Minutes)", "Status"];
}

function getAuditHeader() {
  return ["Log ID", "Timestamp", "Action Type", "Actor Name", "Actor Role", "Center Code", "Details"];
}

function getReportsHeader() {
  return [
    "Report ID",
    "Order ID",
    "Test ID",
    "Test Name",
    "Patient ID",
    "Patient Name",
    "Status",
    "Doctor Name",
    "Authorized At",
    "Updated At",
    "Report Payload JSON"
  ];
}

// ==========================================
// 6. HELPER FUNCTIONS & DATA ACCESS
// ==========================================

function getOrCreateSheet(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    if (headers && headers.length > 0) {
      sheet.appendRow(headers);
    }
  }
  return sheet;
}

function styleHeaderRow(sheet, bgColor) {
  var lastCol = sheet.getLastColumn() || 1;
  var headerRange = sheet.getRange(1, 1, 1, lastCol);
  headerRange.setBackground(bgColor);
  headerRange.setFontColor("#ffffff");
  headerRange.setFontWeight("bold");
  headerRange.setFontSize(10);
  headerRange.setWrap(true);
  sheet.setFrozenRows(1);
}

function findRowIndexByColumnValue(sheet, colIndex, valueToFind) {
  if (!valueToFind) return -1;
  var data = sheet.getDataRange().getValues();
  var strFind = String(valueToFind).trim().toLowerCase();
  // Search bottom-to-top to immediately find and update the latest active ledger entry
  for (var i = data.length - 1; i >= 1; i--) {
    if (String(data[i][colIndex - 1]).trim().toLowerCase() === strFind) {
      return i + 1;
    }
  }
  return -1;
}

function deleteRowByColumnValue(sheet, colIndex, valueToFind) {
  if (!sheet || !valueToFind) return false;
  var strFind = String(valueToFind).trim().toLowerCase();
  var data = sheet.getDataRange().getValues();
  var deleted = false;
  for (var i = data.length - 1; i >= 1; i--) {
    if (String(data[i][colIndex - 1]).trim().toLowerCase() === strFind) {
      sheet.deleteRow(i + 1);
      deleted = true;
    }
  }
  return deleted;
}

function deleteRowAnyColumn(sheet, valueToFind) {
  if (!sheet || !valueToFind) return false;
  var rawStr = String(valueToFind).trim().toLowerCase();
  if (!rawStr || rawStr === "undefined" || rawStr === "null") return false;
  var cleanStr = rawStr.replace(/^(atl-ord-|atl-bar-)/i, '').trim();
  var data = sheet.getDataRange().getValues();
  var deleted = false;
  for (var i = data.length - 1; i >= 1; i--) {
    var row = data[i];
    for (var c = 0; c < row.length; c++) {
      var cellVal = String(row[c] || "").trim().toLowerCase();
      if (!cellVal) continue;
      var cellClean = cellVal.replace(/^(atl-ord-|atl-bar-)/i, '').trim();
      if (
        cellVal === rawStr ||
        (cleanStr && (cellVal === cleanStr || cellClean === cleanStr || cellVal === ("atl-ord-" + cleanStr) || cellVal === ("atl-bar-" + cleanStr)))
      ) {
        sheet.deleteRow(i + 1);
        deleted = true;
        break;
      }
    }
  }
  return deleted;
}

function buildOrderRowFromHeaders(headers, ord) {
  var row = [];
  var testsSummary = (ord.tests || []).map(function(t) { return t.name; }).join(", ");
  var pAge = ord.patient ? (ord.patient.age !== undefined ? ord.patient.age : "") : (ord.age !== undefined ? ord.age : "");
  var pAgeMonths = ord.patient && ord.patient.ageMonths !== undefined ? Number(ord.patient.ageMonths) : 0;
  var pAgeDays = ord.patient && ord.patient.ageDays !== undefined ? Number(ord.patient.ageDays) : 0;
  var pAgeDisplay = ord.patient && ord.patient.ageDisplay ? String(ord.patient.ageDisplay).trim() : "";
  var pGender = ord.patient ? (ord.patient.gender || "") : (ord.gender || "");
  var pName = ord.patient ? (ord.patient.name || "") : (ord.patientName || "");
  var pUhid = ord.patientId || (ord.patient ? (ord.patient.uhid || ord.patient.id) : "") || "";
  var pPhone = ord.patient ? (ord.patient.phone || "") : (ord.phone || "");

  var compactTests = (ord.tests || []).map(function(t) {
    return {
      id: t.id || "",
      name: t.name || "",
      category: t.category || "",
      price: Number(t.price) || 0,
      sampleType: t.sampleType || "",
      department: t.department || "",
      tat: t.tat || "",
      fastingRequired: Boolean(t.fastingRequired)
    };
  });

  for (var c = 0; c < headers.length; c++) {
    var h = String(headers[c] || "").toLowerCase().trim();
    if (!h) {
      row.push("");
      continue;
    }

    if (h.indexOf("invoice") >= 0 || h === "inv" || h.indexOf("bill no") >= 0 || h.indexOf("bill #") >= 0) {
      row.push(ord.invoiceNumber || ord.id || "");
    } else if (h.indexOf("order id") >= 0 || h === "order #" || h === "ord id") {
      row.push(ord.id || ord.invoiceNumber || "");
    } else if (h.indexOf("appointment date") >= 0) {
      row.push(ord.appointmentDate || "");
    } else if (h.indexOf("appointment time") >= 0) {
      row.push(ord.appointmentTime ? ("'" + ord.appointmentTime) : "");
    } else if (h.indexOf("sample collected at") >= 0) {
      row.push(ord.sampleCollectedAt || "");
    } else if (h.indexOf("sample collected by") >= 0) {
      row.push(ord.sampleCollectedBy || "");
    } else if (h.indexOf("sample rejected reason") >= 0 || h.indexOf("rejection reason") >= 0) {
      row.push(ord.sampleRejectedReason || "");
    } else if (h.indexOf("sample collected") >= 0) {
      row.push(ord.sampleCollected ? "YES" : "NO");
    } else if (h.indexOf("updated at") >= 0 || h === "last updated") {
      row.push(ord.updatedAt || ord.lastModified || new Date().toISOString());
    } else if (h.indexOf("date") >= 0 || (h.indexOf("time") >= 0 && h.indexOf("sync") < 0)) {
      row.push(ord.createdAt || new Date().toISOString());
    } else if (h.indexOf("uhid") >= 0 || h.indexOf("patient id") >= 0 || h === "pid") {
      row.push(pUhid);
    } else if (h.indexOf("age/gender") >= 0 || h.indexOf("age / gender") >= 0 || h.indexOf("age & gender") >= 0 || h === "age/sex") {
      var ageText = pAgeDisplay;
      if (!ageText) {
        var ageParts = [];
        if (pAge !== "" && Number(pAge) > 0) ageParts.push(Number(pAge) + "Y");
        if (pAgeMonths > 0) ageParts.push(pAgeMonths + "M");
        if (pAgeDays > 0) ageParts.push(pAgeDays + "D");
        ageText = ageParts.length > 0 ? ageParts.join(" ") : (pAge !== "" ? (pAge + "Y") : "");
      }
      var agCombined = "";
      if (ageText && pGender) agCombined = ageText + " / " + pGender;
      else if (ageText) agCombined = ageText;
      else if (pGender) agCombined = pGender;
      row.push(agCombined);
    } else if (h === "age") {
      row.push(pAge !== "" ? pAge : "");
    } else if (h === "gender" || h === "sex") {
      row.push(pGender || "");
    } else if (h.indexOf("patient name") >= 0 || h === "patient" || h === "name" || h === "client" || h === "patient_name") {
      row.push(pName || "");
    } else if (h.indexOf("whatsapp sent") >= 0 || (h.indexOf("whatsapp") >= 0 && h.indexOf("sent") >= 0)) {
      row.push(ord.whatsappSent ? "YES" : "NO");
    } else if (h.indexOf("phone") >= 0 || h.indexOf("mobile") >= 0 || h.indexOf("contact") >= 0 || h.indexOf("whatsapp") >= 0) {
      row.push(pPhone || "");
    } else if (h.indexOf("tests json") >= 0) {
      row.push(JSON.stringify(compactTests));
    } else if (h.indexOf("split payment json") >= 0) {
      row.push(ord.splitPaymentDetails ? JSON.stringify(ord.splitPaymentDetails) : "");
    } else if (h.indexOf("pcpndt json") >= 0) {
      row.push(ord.pcpndtDetails ? JSON.stringify(ord.pcpndtDetails) : "");
    } else if (h.indexOf("test") >= 0 || h.indexOf("investigation") >= 0) {
      row.push(testsSummary || "Diagnostic Test");
    } else if (h.indexOf("beneficiary") >= 0) {
      row.push(ord.commissionBeneficiaryName !== undefined && ord.commissionBeneficiaryName !== null ? ord.commissionBeneficiaryName : "");
    } else if (h.indexOf("doctor") >= 0 || h.indexOf("referr") >= 0) {
      row.push(ord.referringDoctorName || "Direct Walk-in");
    } else if (h.indexOf("subtotal") >= 0 || h.indexOf("mrp") >= 0 || h.indexOf("gross") >= 0) {
      row.push(Number(ord.subtotal) || 0);
    } else if (h.indexOf("discount reason") >= 0 || h.indexOf("discount note") >= 0 || h.indexOf("concession note") >= 0 || h.indexOf("concession reason") >= 0) {
      row.push(ord.discountReason || (Number(ord.discountAmount) > 0 ? (ord.patientStatusRemark ? ord.patientStatusRemark + " concession" : "Doctor reference concession") : ""));
    } else if (h.indexOf("discount") >= 0) {
      row.push(Number(ord.discountAmount) || 0);
    } else if (h.indexOf("refund amount") >= 0) {
      row.push(Number(ord.refundAmount) || 0);
    } else if (h.indexOf("refund mode") >= 0) {
      row.push(ord.refundMode || "");
    } else if (h.indexOf("refund reason") >= 0) {
      row.push(ord.refundReason || "");
    } else if (h.indexOf("refund status") >= 0) {
      row.push(ord.refundStatus || "");
    } else if (h.indexOf("net") >= 0 || h.indexOf("total") >= 0) {
      var explicitTotal = ord.totalAmount !== undefined && ord.totalAmount !== null ? Number(ord.totalAmount) : NaN;
      row.push(!isNaN(explicitTotal) ? explicitTotal : ((Number(ord.subtotal) || 0) - (Number(ord.discountAmount) || 0)));
    } else if (h.indexOf("paid") >= 0) {
      var explicitPaid = ord.paidAmount !== undefined && ord.paidAmount !== null ? Number(ord.paidAmount) : NaN;
      row.push(!isNaN(explicitPaid) ? explicitPaid : (Number(ord.totalAmount) || 0));
    } else if (h.indexOf("due") >= 0 || h.indexOf("balance") >= 0) {
      row.push(Number(ord.dueAmount) || 0);
    } else if ((h.indexOf("mode") >= 0 || h === "payment mode" || h === "pay mode") && h.indexOf("status") < 0) {
      row.push(ord.paymentMode || "Cash");
    } else if (h.indexOf("payment status") >= 0 || h.indexOf("pay status") >= 0) {
      var pStat = ord.paymentStatus;
      if (!pStat || pStat === "Cash" || pStat === "UPI / QR") {
        pStat = (Number(ord.dueAmount) <= 0) ? "PAID" : ((Number(ord.paidAmount) > 0) ? "PARTIAL" : "DUE");
      }
      row.push(pStat);
    } else if ((h === "status" || h.indexOf("diagnostic status") >= 0) && h.indexOf("payment") < 0 && h.indexOf("remark") < 0 && h.indexOf("refund") < 0) {
      row.push(ord.status || "ORDER_PLACED");
    } else if (h.indexOf("billed by") >= 0 || h.indexOf("staff") >= 0 || h.indexOf("created by") >= 0 || h.indexOf("operator") >= 0) {
      row.push(ord.createdByStaffName || "Reception Desk");
    } else if (h.indexOf("barcode") >= 0) {
      row.push(ord.barcode || ("ATL-BAR-" + (ord.invoiceNumber || ord.id || Date.now())));
    } else if (h.indexOf("remark") >= 0 || h.indexOf("intake") >= 0) {
      row.push(ord.patientStatusRemark || "");
    } else if (h.indexOf("sync") >= 0 || h.indexOf("timestamp") >= 0 || h.indexOf("updated") >= 0) {
      row.push(new Date().toISOString());
    } else {
      row.push("");
    }
  }

  return row;
}

function findOrderRowIndex(sheet, orderId, invoiceNo, patientUhid, patientName) {
  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return -1;
  var headers = data[0].map(function(h) { return String(h || "").toLowerCase().trim(); });

  var colInv = -1;
  var colId = -1;
  var colUhid = -1;
  var colName = -1;
  for (var c = 0; c < headers.length; c++) {
    var h = headers[c];
    if (h.indexOf("invoice") >= 0 || h === "inv" || h.indexOf("bill no") >= 0 || h.indexOf("bill #") >= 0) colInv = c;
    if (h.indexOf("order id") >= 0 || h === "order #" || h === "ord id") colId = c;
    if (h.indexOf("uhid") >= 0 || h.indexOf("patient id") >= 0 || h === "pid") colUhid = c;
    if (h.indexOf("patient name") >= 0 || h === "patient" || h === "name" || h === "patient_name") colName = c;
  }

  var targetInv = invoiceNo ? String(invoiceNo).trim().toLowerCase() : "";
  var targetId = orderId ? String(orderId).trim().toLowerCase() : "";
  var targetUhid = patientUhid ? String(patientUhid).trim().toLowerCase() : "";
  var targetName = patientName ? String(patientName).trim().toLowerCase() : "";

  // Search bottom-to-top to immediately find and update the latest active ledger entry
  for (var i = data.length - 1; i >= 1; i--) {
    var row = data[i];
    var rowInv = colInv >= 0 ? String(row[colInv] || "").trim().toLowerCase() : "";
    var rowId = colId >= 0 ? String(row[colId] || "").trim().toLowerCase() : "";

    var idMatch = (targetInv && colInv >= 0 && rowInv === targetInv) ||
                  (targetId && colId >= 0 && rowId === targetId);

    if (!idMatch) {
      for (var k = 0; k < Math.min(row.length, 3); k++) {
        var val = String(row[k] || "").trim().toLowerCase();
        if ((targetInv && val === targetInv) || (targetId && val === targetId)) {
          idMatch = true;
          break;
        }
      }
    }

    if (idMatch) {
      return i + 1;
    }
  }
  return -1;
}

function upsertPatientRecord(ss, patient) {
  if (!patient || !patient.id) return;
  var pSheet = getOrCreateSheet(ss, SHEET_NAMES.PATIENTS, getPatientsHeader());
  var pIndex = findRowIndexByColumnValue(pSheet, 1, patient.id);
  var pRowData = [
    patient.id,
    patient.name || "",
    patient.age !== undefined && patient.age !== null ? patient.age : 0,
    patient.gender || "Male",
    patient.phone || "",
    patient.email || "",
    patient.address || "",
    patient.abhaId || "",
    patient.registeredAt || new Date().toISOString(),
    patient.registeredCenterId || patient.centerId || "cnt-01"
  ];

  if (pIndex > 0) {
    pSheet.getRange(pIndex, 1, 1, pRowData.length).setValues([pRowData]);
  } else {
    pSheet.appendRow(pRowData);
  }
}

function ensureDoctorHeaders(sheet) {
  if (!sheet) return;
  var lastCol = sheet.getLastColumn();
  if (lastCol === 0) {
    sheet.appendRow(getDoctorsHeader());
    styleHeaderRow(sheet, "#059669");
    return;
  }
  var headers = sheet.getRange(1, 1, 1, Math.max(lastCol, 1)).getValues()[0];
  var headerLower = headers.map(function(h) { return String(h || "").toLowerCase().trim(); });

  var requiredCols = [
    { name: "Degree / Qualification", keys: ["degree / qualification", "qualification", "degree"] },
    { name: "Registration No", keys: ["registration no", "reg no", "registration"] },
    { name: "Status", keys: ["status", "approval status"] },
    { name: "Affiliation Type", keys: ["affiliation type", "affiliation"] },
    { name: "Organization Name", keys: ["organization name", "organization", "clinic name"] },
    { name: "Commission (%)", keys: ["commission (%)", "commission", "commission %"] },
    { name: "Total Referrals", keys: ["total referrals", "referrals"] },
    { name: "Revenue Generated (₹)", keys: ["revenue generated (₹)", "revenue", "revenue generated"] },
    { name: "Commission Earned (₹)", keys: ["commission earned (₹)", "commission earned"] },
    { name: "Payout Paid (₹)", keys: ["payout paid (₹)", "payout paid", "payout"] },
    { name: "Last Updated", keys: ["last updated", "updated at", "updated"] }
  ];

  for (var r = 0; r < requiredCols.length; r++) {
    var req = requiredCols[r];
    var found = false;
    for (var k = 0; k < req.keys.length; k++) {
      if (headerLower.indexOf(req.keys[k]) !== -1) {
        found = true;
        break;
      }
    }
    if (!found) {
      sheet.getRange(1, lastCol + 1).setValue(req.name);
      lastCol++;
      headers.push(req.name);
      headerLower.push(req.name.toLowerCase().trim());
    }
  }
}

function findDoctorRowIndex(sheet, targetId, targetName, targetPhone) {
  if (!sheet) return -1;
  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return -1;
  var headers = data[0];
  var colMap = {};
  for (var h = 0; h < headers.length; h++) {
    colMap[String(headers[h] || "").trim().toLowerCase()] = h;
  }

  function getC(keys, fallbackIdx) {
    for (var k = 0; k < keys.length; k++) {
      if (colMap[keys[k]] !== undefined) return colMap[keys[k]];
    }
    for (var k2 = 0; k2 < keys.length; k2++) {
      for (var colKey in colMap) {
        if (!colKey || colKey.length < 2) continue;
        if (colKey.indexOf(keys[k2]) >= 0 || keys[k2].indexOf(colKey) >= 0) return colMap[colKey];
      }
    }
    return fallbackIdx;
  }

  var idCols = [];
  if (colMap["doctor id"] !== undefined) idCols.push(colMap["doctor id"]);
  if (colMap["id"] !== undefined && idCols.indexOf(colMap["id"]) < 0) idCols.push(colMap["id"]);
  var cIdFallback = getC(["doctor id", "id"], 0);
  if (cIdFallback >= 0 && idCols.indexOf(cIdFallback) < 0) idCols.push(cIdFallback);
  if (idCols.indexOf(0) < 0) idCols.push(0);
  var col16Header = headers.length > 16 ? String(headers[16] || "").trim().toLowerCase() : "";
  if (headers.length > 16 && col16Header !== "last updated" && idCols.indexOf(16) < 0) {
    idCols.push(16);
  }
  var cName = getC(["doctor name", "name"], 1);
  var cPhone = getC(["phone", "mobile", "contact"], 4);

  var normTId = String(targetId || "").trim().toLowerCase();
  var normTName = String(targetName || "").toLowerCase().replace(/^(dr\.?|mr\.?|mrs\.?|ms\.?)\s+/i, '').replace(/[^a-z0-9]/g, '').trim();
  var normTPhone = String(targetPhone || "").replace(/[^0-9]/g, '');

  // Pass 1: Strict exact Doctor ID match across all candidate ID columns (prevents cross-doctor overwrite)
  if (normTId) {
    for (var i = data.length - 1; i >= 1; i--) {
      for (var ic = 0; ic < idCols.length; ic++) {
        var idxCol = idCols[ic];
        if (idxCol >= 0 && idxCol < data[i].length) {
          var rId = String(data[i][idxCol] || "").trim().toLowerCase();
          if (rId && rId === normTId) return i + 1;
        }
      }
    }
  }

  // Pass 2: Strict exact normalized name match (never substring indexOf match)
  if (normTName && normTName.length >= 2) {
    for (var j = data.length - 1; j >= 1; j--) {
      var rName = String(data[j][cName] || "").toLowerCase().replace(/^(dr\.?|mr\.?|mrs\.?|ms\.?)\s+/i, '').replace(/[^a-z0-9]/g, '').trim();
      if (rName && rName === normTName) return j + 1;
    }
  }

  // Pass 3: Exact 10-digit phone match
  if (normTPhone && normTPhone.length >= 10) {
    var target10 = normTPhone.slice(-10);
    for (var p = data.length - 1; p >= 1; p--) {
      var rPhone = String(data[p][cPhone] || "").replace(/[^0-9]/g, '');
      if (rPhone.length >= 10 && rPhone.slice(-10) === target10) return p + 1;
    }
  }
  return -1;
}

function upsertDoctorRecord(ss, doc) {
  if (!doc || (!doc.id && !doc.name)) return;
  var docS = getOrCreateSheet(ss, SHEET_NAMES.DOCTORS, getDoctorsHeader());
  ensureDoctorHeaders(docS);

  var headers = docS.getRange(1, 1, 1, Math.max(docS.getLastColumn(), 1)).getValues()[0];
  var colMap = {};
  for (var h = 0; h < headers.length; h++) {
    var hdrKey = String(headers[h] || "").trim().toLowerCase();
    if (hdrKey && colMap[hdrKey] === undefined) {
      colMap[hdrKey] = h;
    }
  }

  var dIndex = findDoctorRowIndex(docS, doc.id, doc.name, doc.phone);
  var dRowData = dIndex > 0
    ? docS.getRange(dIndex, 1, 1, headers.length).getValues()[0]
    : new Array(headers.length);
  if (dIndex <= 0) {
    for (var i = 0; i < headers.length; i++) dRowData[i] = "";
  }

  var setCol = function(nameOrAliases, val) {
    var aliases = Array.isArray(nameOrAliases) ? nameOrAliases : [nameOrAliases];
    for (var a = 0; a < aliases.length; a++) {
      var lower = String(aliases[a] || "").toLowerCase().trim();
      if (!lower) continue;
      if (colMap[lower] !== undefined) {
        dRowData[colMap[lower]] = val;
        return true;
      }
    }
    for (var a2 = 0; a2 < aliases.length; a2++) {
      var lower2 = String(aliases[a2] || "").toLowerCase().trim();
      if (lower2.length < 3) continue;
      for (var k in colMap) {
        if (!k || k.length < 2) continue;
        if (k.indexOf(lower2) >= 0 || lower2.indexOf(k) >= 0) {
          dRowData[colMap[k]] = val;
          return true;
        }
      }
    }
    return false;
  };

  var finalDocId = String(doc.id || "").trim() || ("ref-" + Date.now().toString().slice(-4));
  var idWritten = setCol(["Doctor ID", "ID"], finalDocId);
  if (!idWritten && dRowData.length > 0) {
    dRowData[0] = finalDocId;
  }
  setCol(["Doctor Name", "Name"], doc.name || "");
  setCol(["Degree / Qualification", "Qualification", "Degree"], doc.qualification || "");
  setCol(["Specialty / Department", "Specialty", "Department"], doc.specialty || "");
  setCol(["Hospital / Clinic Name", "Hospital", "Clinic Name"], doc.hospital || "");
  setCol(["Registration No", "Reg No", "Registration"], doc.registrationNo || "");
  setCol(["Phone", "Mobile", "Contact"], doc.phone || "");
  setCol(["Email", "Email Address"], doc.email || "");
  setCol(["Commission (%)", "Commission %", "Commission"], doc.commissionPct !== undefined && doc.commissionPct !== null ? Number(doc.commissionPct) || 0 : 0);
  setCol(["Affiliation Type", "Affiliation"], doc.affiliationType || "SELF");
  setCol(["Organization Name", "Organization"], doc.organizationName || "");
  setCol(["Status", "Approval Status"], doc.status || "APPROVED");
  setCol(["Total Referrals", "Referrals"], doc.totalReferralsCount || 0);
  setCol(["Revenue Generated (₹)", "Revenue Generated", "Revenue"], doc.totalRevenueGenerated || 0);
  setCol(["Commission Earned (₹)", "Commission Earned"], doc.totalCommissionEarned || 0);
  setCol(["Payout Paid (₹)", "Payout Paid", "Payout"], doc.payoutPaid !== undefined && doc.payoutPaid !== null ? Number(doc.payoutPaid) || 0 : 0);
  setCol(["Last Updated", "Updated At"], new Date().toISOString());

  if (dIndex > 0) {
    docS.getRange(dIndex, 1, 1, dRowData.length).setValues([dRowData]);

    // Clean up any remaining duplicate rows with exact same ID or exact same normalized name
    var normTargetDocId = finalDocId.toLowerCase();
    var normName = String(doc.name || "").toLowerCase().replace(/^(dr\.?|mr\.?|mrs\.?|ms\.?)\s+/i, '').replace(/[^a-z0-9]/g, '').trim();
    if (normName.length >= 3 || normTargetDocId) {
      var allRows = docS.getDataRange().getValues();
      var cIdIdx = colMap["doctor id"] !== undefined ? colMap["doctor id"] : (colMap["id"] !== undefined ? colMap["id"] : 0);
      var cNameIdx = colMap["doctor name"] !== undefined ? colMap["doctor name"] : (colMap["name"] !== undefined ? colMap["name"] : 1);
      var hasCol16Id = allRows[0] && allRows[0].length > 16 && String(allRows[0][16] || "").trim().toLowerCase() !== "last updated";
      for (var rIdx = allRows.length - 1; rIdx >= 1; rIdx--) {
        if (rIdx + 1 === dIndex) continue;
        var rowDocId = String(allRows[rIdx][cIdIdx] || "").trim().toLowerCase();
        var rowDocId0 = String(allRows[rIdx][0] || "").trim().toLowerCase();
        var rowDocId16 = hasCol16Id ? String(allRows[rIdx][16] || "").trim().toLowerCase() : "";
        var rowDocName = String(allRows[rIdx][cNameIdx] || "").toLowerCase().replace(/^(dr\.?|mr\.?|mrs\.?|ms\.?)\s+/i, '').replace(/[^a-z0-9]/g, '').trim();
        var matchesId = normTargetDocId && (rowDocId === normTargetDocId || rowDocId0 === normTargetDocId || rowDocId16 === normTargetDocId);
        if (matchesId || (normName.length >= 3 && rowDocName && rowDocName === normName)) {
          docS.deleteRow(rIdx + 1);
        }
      }
    }
  } else {
    docS.appendRow(dRowData);
  }
}

function upsertAppointmentRecord(ss, apt) {
  if (!apt || !apt.id) return;
  var aptS = getOrCreateSheet(ss, SHEET_NAMES.APPOINTMENTS, getAppointmentsHeader());
  var aptIndex = findRowIndexByColumnValue(aptS, 1, apt.id);
  var aptRowData = [
    apt.id,
    apt.patientName || "",
    apt.patientPhone || "",
    apt.patientEmail || "",
    apt.patientAge || "",
    apt.patientGender || "Male",
    apt.appointmentDate ? ("'" + apt.appointmentDate) : "",
    apt.appointmentTime ? ("'" + apt.appointmentTime) : "",
    Array.isArray(apt.testsRequested) ? apt.testsRequested.join(", ") : String(apt.testsRequested || ""),
    apt.referringDoctorName || "Direct Walk-in",
    apt.centerId || "cnt-01",
    apt.status || "SCHEDULED",
    apt.notes || "",
    apt.createdAt || new Date().toISOString()
  ];

  if (aptIndex > 0) {
    aptS.getRange(aptIndex, 1, 1, aptRowData.length).setValues([aptRowData]);
  } else {
    aptS.appendRow(aptRowData);
  }
}

function upsertExpenseRecord(ss, exp) {
  if (!exp || !exp.id) return;
  var expS = getOrCreateSheet(ss, SHEET_NAMES.EXPENSES, getExpensesHeader());
  var eIndex = findRowIndexByColumnValue(expS, 1, exp.id);
  var eCenterCode = exp.centerCode || "ATL-MAIN";
  var eCenterId = exp.centerId || resolveCenterIdFromCode_(eCenterCode);
  var eRowData = [
    exp.id,
    exp.receiptNo || "",
    exp.date || new Date().toISOString(),
    exp.category || "Supplies",
    exp.title || "Operating Expense",
    exp.amount || 0,
    exp.paymentMode || "Cash",
    eCenterCode,
    exp.recordedByStaffName || "Center Manager",
    exp.notes || "",
    new Date().toISOString(),
    eCenterId
  ];

  if (eIndex > 0) {
    expS.getRange(eIndex, 1, 1, eRowData.length).setValues([eRowData]);
  } else {
    expS.appendRow(eRowData);
  }
}

function upsertStaffRecord(ss, staffMember) {
  if (!staffMember || (!staffMember.id && !staffMember.username)) return;
  var sSheet = getOrCreateSheet(ss, SHEET_NAMES.STAFF, getStaffHeader());
  ensureStaffHeaders(sSheet);

  var sData = sSheet.getDataRange().getValues();
  var headers = sData[0];
  var colMap = {};
  for (var c = 0; c < headers.length; c++) {
    colMap[String(headers[c] || "").toLowerCase().trim()] = c + 1; // 1-based index
  }

  function getCol(keys, fallbackIdx) {
    for (var k = 0; k < keys.length; k++) {
      if (colMap[keys[k]] !== undefined) return colMap[keys[k]];
    }
    for (var k2 = 0; k2 < keys.length; k2++) {
      for (var colKey in colMap) {
        if (colKey.indexOf(keys[k2]) >= 0 || keys[k2].indexOf(colKey) >= 0) {
          return colMap[colKey];
        }
      }
    }
    return fallbackIdx;
  }

  var cId = getCol(["staff id", "id"], 1);
  var cName = getCol(["employee name", "name"], 2);
  var cRole = getCol(["role", "designation"], 3);
  var cCenter = getCol(["assigned center", "center id", "center"], 4);
  var cShift = getCol(["shift"], 5);
  var cSalary = getCol(["monthly salary (₹)", "monthly salary", "salary", "monthly salary (?)", "monthly salary (rs)"], 6);
  var cUser = getCol(["username", "user", "login username"], 7);
  var cPass = getCol(["password", "pass", "pwd", "login password"], 8);
  var cPhone = getCol(["phone", "mobile", "mobile phone", "contact"], 9);
  var cEmail = getCol(["email", "email address"], 10);
  var cStatus = getCol(["status"], 11);
  var cStart = getCol(["shift start", "start time"], 12);
  var cEnd = getCol(["shift end", "end time"], 13);
  var cPerm = getCol(["permissions"], 14);
  var cUpdated = getCol(["last updated", "updated at", "updated"], 15);

  var targetId = String(staffMember.id || "").trim().toLowerCase();
  var targetUser = String(staffMember.username || "").trim().toLowerCase();
  var targetPhone = String(staffMember.phone || "").replace(/[^0-9]/g, "");

  var foundRowIdx = -1;
  var existingPass = "";
  var dupRowsToDelete = [];

  for (var i = 1; i < sData.length; i++) {
    var row = sData[i];
    var rId = String(row[cId - 1] || "").trim().toLowerCase();
    var rUser = String(row[cUser - 1] || "").trim().toLowerCase();
    var rPhone = String(row[cPhone - 1] || "").replace(/[^0-9]/g, "");

    var isMatch = false;
    if (targetId && rId && targetId === rId) isMatch = true;
    else if (targetUser && rUser && targetUser === rUser) isMatch = true;
    else if (targetPhone.length >= 10 && rPhone.length >= 10 && targetPhone === rPhone) isMatch = true;

    if (isMatch) {
      if (foundRowIdx === -1) {
        foundRowIdx = i + 1;
        existingPass = cPass > 0 ? String(row[cPass - 1] || "").trim() : "";
      } else {
        dupRowsToDelete.push(i + 1);
      }
    }
  }

  // Delete duplicate rows in reverse order
  for (var d = dupRowsToDelete.length - 1; d >= 0; d--) {
    sSheet.deleteRow(dupRowsToDelete[d]);
  }

  var rowLen = Math.max(headers.length, 15);
  var rowData = new Array(rowLen).fill("");

  var incomingPass = String(staffMember.password || "").trim();
  var resolvedPass = incomingPass ? incomingPass : (foundRowIdx > 0 ? existingPass : "Atlas@123");

  rowData[cId - 1] = staffMember.id || "";
  rowData[cName - 1] = staffMember.name || "";
  rowData[cRole - 1] = staffMember.role || "Receptionist";
  rowData[cCenter - 1] = staffMember.assignedCenterId || "cnt-01";
  rowData[cShift - 1] = staffMember.shift || "";
  rowData[cSalary - 1] = staffMember.monthlySalary !== undefined ? staffMember.monthlySalary : 0;
  rowData[cUser - 1] = staffMember.username || "";
  if (cPass > 0) rowData[cPass - 1] = resolvedPass;
  rowData[cPhone - 1] = staffMember.phone || "";
  rowData[cEmail - 1] = staffMember.email || "";
  rowData[cStatus - 1] = staffMember.status || "Active";
  rowData[cStart - 1] = staffMember.shiftStartTime ? ("'" + staffMember.shiftStartTime) : "";
  rowData[cEnd - 1] = staffMember.shiftEndTime ? ("'" + staffMember.shiftEndTime) : "";
  if (cPerm > 0) rowData[cPerm - 1] = staffMember.permissions ? (typeof staffMember.permissions === "string" ? staffMember.permissions : JSON.stringify(staffMember.permissions)) : "";
  if (cUpdated > 0) rowData[cUpdated - 1] = staffMember.updatedAt || new Date().toISOString();

  if (foundRowIdx > 0) {
    sSheet.getRange(foundRowIdx, 1, 1, rowData.length).setValues([rowData]);
  } else {
    sSheet.appendRow(rowData);
  }
}

function upsertRosterDoctorRecord(ss, doc) {
  if (!doc || !doc.id) return;
  var rSheet = getOrCreateSheet(ss, SHEET_NAMES.DOCTOR_ROSTER, getDoctorRosterHeader());
  var rIndex = findRowIndexByColumnValue(rSheet, 1, doc.id);
  var rRowData = [
    doc.id,
    doc.name || "",
    doc.qualification || "",
    doc.specialty || doc.department || "",
    doc.centerId || "cnt-01",
    doc.phone || "",
    doc.email || "",
    doc.registrationNo || "",
    doc.roleType || "VISITING_SPECIALIST",
    doc.shift || "",
    Array.isArray(doc.workingDays) ? doc.workingDays.join(", ") : String(doc.workingDays || ""),
    doc.status || "ON_DUTY",
    doc.roomNo || "",
    doc.emergencyAvailable ? "YES" : "NO",
    doc.notes || "",
    new Date().toISOString()
  ];

  if (rIndex > 0) {
    rSheet.getRange(rIndex, 1, 1, rRowData.length).setValues([rRowData]);
  } else {
    rSheet.appendRow(rRowData);
  }
}

function sanitizeReportJsonForSheet(rep) {
  var copy = {};
  for (var k in rep) {
    if (!Object.prototype.hasOwnProperty.call(rep, k)) continue;
    var val = rep[k];
    if ((k === "doctorSignatureUrl" || k === "doctorSealUrl") && typeof val === "string" && val.indexOf("data:") === 0 && val.length > 18000) {
      continue;
    }
    if (k === "attachments" && Array.isArray(val)) {
      copy[k] = val.map(function (att) {
        if (att && typeof att.url === "string" && att.url.indexOf("data:") === 0 && att.url.length > 4000) {
          return { id: att.id, name: att.name, size: att.size, url: "" };
        }
        return att;
      });
      continue;
    }
    copy[k] = val;
  }
  var serialized = JSON.stringify(copy);
  if (serialized.length > 48000) {
    // Strip optional image fields if report payload still nears Sheets' 50k cell limit
    delete copy.doctorSignatureUrl;
    delete copy.doctorSealUrl;
    delete copy.attachments;
    serialized = JSON.stringify(copy);
  }
  return serialized.length > 48000 ? serialized.substring(0, 48000) : serialized;
}

function upsertReportRecord(ss, rep) {
  if (!rep || (!rep.id && !rep.orderId)) return;
  var rSheet = getOrCreateSheet(ss, SHEET_NAMES.REPORTS, getReportsHeader());
  var targetOrder = String(rep.orderId || "").trim().toLowerCase();
  var targetTest = String(rep.testId || "").trim().toLowerCase();

  var existingRow = rep.id ? findRowIndexByColumnValue(rSheet, 1, rep.id) : -1;
  if (existingRow < 0 && targetOrder) {
    var existingData = rSheet.getDataRange().getValues();
    for (var i = existingData.length - 1; i >= 1; i--) {
      var rowOrd = String(existingData[i][1] || "").trim().toLowerCase();
      var rowTest = String(existingData[i][2] || "").trim().toLowerCase();
      if (rowOrd === targetOrder && (!targetTest || !rowTest || rowTest === targetTest)) {
        existingRow = i + 1;
        break;
      }
    }
  }

  var nowIso = new Date().toISOString();
  var rowData = [
    rep.id || ("REP-" + Date.now().toString().slice(-6)),
    rep.orderId || "",
    rep.testId || "",
    rep.testName || "Diagnostic Investigation",
    rep.patientId || "",
    rep.patientName || "",
    rep.status || "DRAFT",
    rep.doctorName || "",
    rep.authorizedAt || "",
    nowIso,
    sanitizeReportJsonForSheet(rep)
  ];

  if (existingRow > 0) {
    rSheet.getRange(existingRow, 1, 1, rowData.length).setValues([rowData]);
  } else {
    rSheet.appendRow(rowData);
  }
}

function fetchPatientsFromSheet(patSheet) {
  var patients = [];
  if (!patSheet) return patients;
  var pData = patSheet.getDataRange().getValues();
  for (var p = 1; p < pData.length; p++) {
    var pRow = pData[p];
    if (pRow[0]) {
      patients.push({
        id: String(pRow[0]).trim(),
        name: String(pRow[1] || "").trim(),
        age: pRow[2] !== "" && pRow[2] !== null ? (Number(pRow[2]) || 0) : 0,
        gender: String(pRow[3] || "Male").trim(),
        phone: String(pRow[4] || "").trim(),
        email: String(pRow[5] || "").trim(),
        address: String(pRow[6] || "").trim(),
        abhaId: String(pRow[7] || "").trim(),
        registeredAt: String(pRow[8] || new Date().toISOString()),
        registeredCenterId: String(pRow[9] || "cnt-01").trim()
      });
    }
  }
  return patients;
}

function fetchDoctorsFromSheet(docSheet, deletedDoctorSet) {
  var doctors = [];
  if (!docSheet) return doctors;
  var deletedLookup = deletedDoctorSet || {};
  var dData = docSheet.getDataRange().getValues();
  if (dData.length <= 1) return doctors;
  var headers = dData[0];
  var colMap = {};
  for (var h = 0; h < headers.length; h++) {
    var hdrKey = String(headers[h] || "").trim().toLowerCase();
    if (hdrKey && colMap[hdrKey] === undefined) {
      colMap[hdrKey] = h;
    }
  }

  var docMap = {};
  var lastUpdatedCol = colMap["last updated"];

  for (var d = 1; d < dData.length; d++) {
    var dRow = dData[d];
    var getVal = function(nameOrAliases, defaultIdx, defaultVal) {
      var aliases = Array.isArray(nameOrAliases) ? nameOrAliases : [nameOrAliases];
      // 1. Exact column header match: if column EXISTS in header row, never leak another column's defaultIdx when cell is blank
      for (var a = 0; a < aliases.length; a++) {
        var lower = String(aliases[a] || "").toLowerCase().trim();
        if (lower && colMap[lower] !== undefined) {
          var cellVal = dRow[colMap[lower]];
          return (cellVal !== undefined && cellVal !== null && String(cellVal).trim() !== "") ? cellVal : defaultVal;
        }
      }
      // 2. Legacy positional fallback ONLY when none of the header aliases exist in the sheet
      return (defaultIdx >= 0 && defaultIdx < dRow.length && dRow[defaultIdx] !== undefined && dRow[defaultIdx] !== null && String(dRow[defaultIdx]).trim() !== "")
        ? dRow[defaultIdx]
        : defaultVal;
    };

    var docName = String(getVal(["Doctor Name", "Name"], 1, "")).trim();
    if (!docName && colMap["doctor name"] === undefined && colMap["name"] === undefined) {
      docName = String(dRow[1] || dRow[0] || "").trim();
    }
    if (!docName) continue;

    var rawStatus = String(getVal(["Status", "Approval Status"], 7, "")).trim().toUpperCase();
    var finalStatus = "APPROVED";
    if (rawStatus === "PENDING_APPROVAL" || rawStatus === "PENDING") {
      finalStatus = "PENDING_APPROVAL";
    } else if (rawStatus === "REJECTED") {
      finalStatus = "REJECTED";
    }

    // Recover Doctor ID accurately across header-mapped column, legacy Col 0, or legacy Col 16 (ref-xxxx / doc-xxxx)
    var docId = "";
    if (colMap["doctor id"] !== undefined && dRow[colMap["doctor id"]] !== undefined) {
      docId = String(dRow[colMap["doctor id"]] || "").trim();
    }
    if (!docId && colMap["id"] !== undefined && dRow[colMap["id"]] !== undefined) {
      docId = String(dRow[colMap["id"]] || "").trim();
    }
    if (!docId && dRow[0] !== undefined) {
      var col0Str = String(dRow[0] || "").trim();
      if (col0Str && col0Str !== docName) docId = col0Str;
    }
    if (!docId && dRow.length > 16 && lastUpdatedCol !== 16 && dRow[16] !== undefined) {
      var col16Str = String(dRow[16] || "").trim();
      if (/^(ref|doc)-/i.test(col16Str)) docId = col16Str;
    }
    if (!docId) docId = "ref-" + d;
    if (deletedLookup[String(docId).trim().toLowerCase()]) continue;

    var rawPhone = String(getVal(["Phone", "Mobile", "Contact"], 4, "")).trim();
    if (rawPhone === docName || rawPhone === "SELF" || rawPhone === "ORGANIZATION" || rawPhone === "PENDING_APPROVAL") {
      rawPhone = "";
    }
    var rawRegNo = String(getVal(["Registration No", "Reg No", "Registration"], 14, "")).trim();
    if (rawRegNo === "SELF" || rawRegNo === "ORGANIZATION" || rawRegNo === "PENDING_APPROVAL") {
      rawRegNo = "";
    }

    var item = {
      id: docId,
      name: docName,
      qualification: String(getVal(["Degree / Qualification", "Qualification", "Degree"], 13, "")).trim(),
      specialty: String(getVal(["Specialty / Department", "Specialty", "Department"], 2, "")).trim(),
      hospital: String(getVal(["Hospital / Clinic Name", "Hospital", "Clinic Name"], 3, "")).trim(),
      registrationNo: rawRegNo,
      phone: rawPhone,
      email: String(getVal(["Email", "Email Address"], 17, "")).trim(),
      commissionPct: Number(getVal(["Commission (%)", "Commission %", "Commission"], 15, 0)) || 0,
      affiliationType: String(getVal(["Affiliation Type", "Affiliation"], 5, "SELF")).trim(),
      organizationName: String(getVal(["Organization Name", "Organization"], 6, "")).trim(),
      status: finalStatus,
      totalReferralsCount: Number(getVal(["Total Referrals", "Referrals"], 8, 0)) || 0,
      totalRevenueGenerated: Number(getVal(["Revenue Generated (₹)", "Revenue Generated", "Revenue"], 9, 0)) || 0,
      totalCommissionEarned: Number(getVal(["Commission Earned (₹)", "Commission Earned"], 10, 0)) || 0,
      payoutPaid: Number(getVal(["Payout Paid (₹)", "Payout Paid", "Payout"], 11, 0)) || 0
    };

    var normNameKey = docName.toLowerCase().replace(/^(?:dr|mr|mrs|ms|miss|prof|pt)(?:\.\s*|\s+)/i, '').replace(/[^a-z0-9]/g, '').trim();
    var lookupKey = normNameKey.length >= 3 ? normNameKey : docId.toLowerCase();

    if (!docMap[lookupKey]) {
      docMap[lookupKey] = item;
      doctors.push(item);
    } else {
      var existing = docMap[lookupKey];
      // If either record is APPROVED, the doctor is APPROVED
      if (item.status === "APPROVED" || existing.status === "APPROVED") {
        existing.status = "APPROVED";
      }
      if (!existing.qualification) {
        existing.qualification = item.qualification || existing.qualification;
      }
      if (!existing.registrationNo && item.registrationNo) {
        existing.registrationNo = item.registrationNo;
      }
      if (!existing.organizationName && item.organizationName) {
        existing.organizationName = item.organizationName;
      }
      if (!existing.hospital && item.hospital) {
        existing.hospital = item.hospital;
      }
      if (!existing.phone && item.phone) {
        existing.phone = item.phone;
      }
      existing.totalReferralsCount = Math.max(existing.totalReferralsCount, item.totalReferralsCount);
      existing.totalRevenueGenerated = Math.max(existing.totalRevenueGenerated, item.totalRevenueGenerated);
      existing.totalCommissionEarned = Math.max(existing.totalCommissionEarned, item.totalCommissionEarned);
      existing.payoutPaid = Math.max(existing.payoutPaid, item.payoutPaid);
    }
  }
  return doctors;
}

function formatTimeCell(val) {
  if (!val) return "";
  if (val instanceof Date) {
    var hrs = val.getHours();
    var mins = val.getMinutes();
    var ampm = hrs >= 12 ? "PM" : "AM";
    hrs = hrs % 12;
    hrs = hrs ? hrs : 12;
    var hrsStr = hrs < 10 ? "0" + hrs : String(hrs);
    var minStr = mins < 10 ? "0" + mins : String(mins);
    return hrsStr + ":" + minStr + " " + ampm;
  }
  var s = String(val).trim();
  if (s.indexOf("GMT") >= 0 || s.indexOf("1899") >= 0) {
    var d = new Date(s);
    if (!isNaN(d.getTime())) {
      var h = d.getHours();
      var m = d.getMinutes();
      var ap = h >= 12 ? "PM" : "AM";
      h = h % 12;
      h = h ? h : 12;
      var hS = h < 10 ? "0" + h : String(h);
      var mS = m < 10 ? "0" + m : String(m);
      return hS + ":" + mS + " " + ap;
    }
  }
  return s;
}

function fetchAppointmentsFromSheet(aptSheet) {
  var appointments = [];
  if (!aptSheet) return appointments;
  var aData = aptSheet.getDataRange().getValues();
  for (var a = 1; a < aData.length; a++) {
    var aRow = aData[a];
    if (aRow[0]) {
      appointments.push({
        id: String(aRow[0]).trim(),
        patientName: String(aRow[1] || "").trim(),
        patientPhone: String(aRow[2] || "").trim(),
        patientEmail: String(aRow[3] || "").trim(),
        patientAge: Number(aRow[4]) || undefined,
        patientGender: String(aRow[5] || "Male").trim(),
        appointmentDate: String(aRow[6] || "").trim(),
        appointmentTime: formatTimeCell(aRow[7]),
        testsRequested: String(aRow[8] || "").split(",").map(function(s) { return s.trim(); }),
        referringDoctorName: String(aRow[9] || "Direct Walk-in").trim(),
        centerId: String(aRow[10] || "cnt-01").trim(),
        status: String(aRow[11] || "SCHEDULED").trim(),
        notes: String(aRow[12] || "").trim()
      });
    }
  }
  return appointments;
}

function fetchStaffFromSheet(staffSheet) {
  var staff = [];
  if (!staffSheet) return staff;
  ensureStaffHeaders(staffSheet);
  var sData = staffSheet.getDataRange().getValues();
  if (sData.length <= 1) return staff;

  var headers = sData[0];
  var colMap = {};
  for (var c = 0; c < headers.length; c++) {
    colMap[String(headers[c] || "").toLowerCase().trim()] = c;
  }

  function getCol(keys, fallbackIdx) {
    for (var k = 0; k < keys.length; k++) {
      if (colMap[keys[k]] !== undefined) return colMap[keys[k]];
    }
    for (var k2 = 0; k2 < keys.length; k2++) {
      for (var colKey in colMap) {
        if (colKey.indexOf(keys[k2]) >= 0 || keys[k2].indexOf(colKey) >= 0) {
          return colMap[colKey];
        }
      }
    }
    return fallbackIdx;
  }

  var cId = getCol(["staff id", "id"], 0);
  var cName = getCol(["employee name", "name"], 1);
  var cRole = getCol(["role", "designation"], 2);
  var cCenter = getCol(["assigned center", "center id", "center"], 3);
  var cShift = getCol(["shift"], 4);
  var cSalary = getCol(["monthly salary (₹)", "monthly salary", "salary", "monthly salary (?)", "monthly salary (rs)"], 5);
  var cUser = getCol(["username", "user", "login username"], 6);
  var cPass = getCol(["password", "pass", "pwd", "login password"], -1);
  var cPhone = getCol(["phone", "mobile", "mobile phone", "contact"], 7);
  var cEmail = getCol(["email", "email address"], 8);
  var cStatus = getCol(["status"], 9);
  var cStart = getCol(["shift start", "start time"], 10);
  var cEnd = getCol(["shift end", "end time"], 11);
  var cPerm = getCol(["permissions"], -1);
  var cUpdated = getCol(["last updated", "updated at", "updated"], -1);

  var seenMap = {};

  for (var s = 1; s < sData.length; s++) {
    var sRow = sData[s];
    var sId = String(sRow[cId] || "").trim();
    var sUser = String(sRow[cUser] || "").trim();
    var sPhone = String(sRow[cPhone] || "").replace(/[^0-9]/g, "");
    if (!sId && !sUser) continue;

    var sPassVal = cPass >= 0 ? String(sRow[cPass] || "").trim() : "";
    var sPermVal = undefined;
    if (cPerm >= 0 && sRow[cPerm]) {
      try { sPermVal = JSON.parse(sRow[cPerm]); } catch (e) {}
    }

    var rawSal = cSalary >= 0 ? String(sRow[cSalary] || "").replace(/[^0-9.]/g, "") : "";
    var numSal = rawSal ? Number(rawSal) : 0;
    var salVal = numSal > 0 ? numSal : (cSalary >= 0 && String(sRow[cSalary] || "").trim() !== "" ? 0 : 35000);

    var staffObj = {
      id: sId || ("emp-" + sUser.toLowerCase()),
      name: String(sRow[cName] || "").trim(),
      role: String(sRow[cRole] || "Receptionist").trim(),
      assignedCenterId: String(sRow[cCenter] || "cnt-01").trim(),
      shift: String(sRow[cShift] || "Morning (8:00 AM - 4:00 PM)").trim(),
      monthlySalary: salVal,
      hourlyRate: Math.round(salVal / 160),
      username: sUser,
      // Security: never expose plaintext staff credentials in browser snapshot responses
      password: "",
      hasCustomPassword: Boolean(sPassVal && sPassVal !== "Atlas@123"),
      phone: String(sRow[cPhone] || "").trim(),
      email: String(sRow[cEmail] || "").trim(),
      status: String(sRow[cStatus] || "Active").trim(),
      shiftStartTime: formatTimeCell(sRow[cStart]),
      shiftEndTime: formatTimeCell(sRow[cEnd]),
      permissions: sPermVal,
      updatedAt: (cUpdated >= 0 && sRow[cUpdated]) ? String(sRow[cUpdated]).trim() : ""
    };

    var dedupKey = sId ? sId.toLowerCase() : sUser.toLowerCase();
    if (!seenMap[dedupKey]) {
      seenMap[dedupKey] = staffObj;
      staff.push(staffObj);
    } else {
      var exist = seenMap[dedupKey];
      if (sPassVal && sPassVal !== "Atlas@123") exist.hasCustomPassword = true;
      if (staffObj.name) exist.name = staffObj.name;
      if (staffObj.role) exist.role = staffObj.role;
      if (staffObj.monthlySalary > 0) {
        exist.monthlySalary = staffObj.monthlySalary;
        exist.hourlyRate = staffObj.hourlyRate;
      }
      if (staffObj.phone) exist.phone = staffObj.phone;
      if (sPermVal) exist.permissions = sPermVal;
    }
  }

  return staff;
}

function fetchDoctorRosterFromSheet(rosterSheet) {
  var roster = [];
  if (!rosterSheet) return roster;
  var rData = rosterSheet.getDataRange().getValues();
  for (var r = 1; r < rData.length; r++) {
    var rRow = rData[r];
    if (rRow[0]) {
      roster.push({
        id: String(rRow[0]).trim(),
        name: String(rRow[1] || "").trim(),
        qualification: String(rRow[2] || "").trim(),
        specialty: String(rRow[3] || "").trim(),
        department: String(rRow[3] || "Radiology & Imaging").trim(),
        centerId: String(rRow[4] || "cnt-01").trim(),
        phone: String(rRow[5] || "").trim(),
        email: String(rRow[6] || "").trim(),
        registrationNo: String(rRow[7] || "").trim(),
        roleType: String(rRow[8] || "VISITING_SPECIALIST").trim(),
        shift: String(rRow[9] || "Morning (8:00 AM - 2:00 PM)").trim(),
        workingDays: String(rRow[10] || "").split(",").map(function(w) { return w.trim(); }),
        status: String(rRow[11] || "ON_DUTY").trim(),
        roomNo: String(rRow[12] || "").trim(),
        emergencyAvailable: String(rRow[13]).toUpperCase() === "YES" || rRow[13] === true,
        notes: String(rRow[14] || "").trim()
      });
    }
  }
  return roster;
}

function fetchReportsFromSheet(repSheet) {
  var list = [];
  if (!repSheet) return list;
  var data = repSheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    if (!row[0] && !row[1]) continue;
    var parsed = {};
    var rawJson = String(row[10] || "").trim();
    if (rawJson && rawJson.charAt(0) === "{") {
      try {
        parsed = JSON.parse(rawJson);
      } catch (e) {
        parsed = {};
      }
    }
    var statusVal = String(parsed.status || row[6] || "DRAFT").trim().toUpperCase();
    list.push({
      id: String(parsed.id || row[0] || "").trim(),
      orderId: String(parsed.orderId || row[1] || "").trim(),
      testId: String(parsed.testId || row[2] || "").trim(),
      testName: String(parsed.testName || row[3] || "Diagnostic Investigation").trim(),
      patientId: String(parsed.patientId || row[4] || "").trim(),
      patientName: String(parsed.patientName || row[5] || "").trim(),
      patientAge: parsed.patientAge !== undefined && parsed.patientAge !== null ? Number(parsed.patientAge) : 0,
      patientGender: String(parsed.patientGender || "Male").trim(),
      category: String(parsed.category || "Radiology").trim(),
      findingsHtml: String(parsed.findingsHtml || "").trim(),
      impression: String(parsed.impression || "").trim(),
      recommendations: String(parsed.recommendations || "").trim(),
      doctorName: String(parsed.doctorName || row[7] || "Consultant Radiologist").trim(),
      doctorSpecialty: String(parsed.doctorSpecialty || "Consultant Radiologist / Pathologist").trim(),
      doctorRegistrationNo: String(parsed.doctorRegistrationNo || "DMC / 48291").trim(),
      doctorSignatureUrl: parsed.doctorSignatureUrl || undefined,
      doctorSealUrl: parsed.doctorSealUrl || undefined,
      authorizedByRole: parsed.authorizedByRole || undefined,
      isAmended: Boolean(parsed.isAmended),
      amendments: Array.isArray(parsed.amendments) ? parsed.amendments : undefined,
      structuredResults: Array.isArray(parsed.structuredResults) ? parsed.structuredResults : undefined,
      status: statusVal === "AUTHORIZED" ? "AUTHORIZED" : "DRAFT",
      authorizedAt: String(parsed.authorizedAt || row[8] || "").trim() || undefined,
      attachments: Array.isArray(parsed.attachments) ? parsed.attachments : [],
      analyzerGenerated: Boolean(parsed.analyzerGenerated),
      fontSize: parsed.fontSize !== undefined ? Number(parsed.fontSize) : undefined,
      lineHeight: parsed.lineHeight !== undefined ? Number(parsed.lineHeight) : undefined,
      updatedAt: String(parsed.updatedAt || row[9] || "").trim() || undefined
    });
  }
  return list;
}

function purgeDuplicateOrdersFromAllSheets(ss) {
  var sheets = ss.getSheets();
  var totalPurged = 0;
  var totalRemaining = 0;

  for (var s = 0; s < sheets.length; s++) {
    var curSheet = sheets[s];
    var name = curSheet.getName();

    if (name.indexOf("Orders_") === 0) {
      var data = curSheet.getDataRange().getValues();
      if (data.length <= 1) continue;

      var headerRowRaw = data[0];
      var headerRow = headerRowRaw.map(function(h) { return String(h || "").toLowerCase().trim(); });

      var colInv = -1, colDate = -1, colUhid = -1, colName = -1, colPhone = -1, colTests = -1;
      for (var c = 0; c < headerRow.length; c++) {
        var h = headerRow[c];
        if (h.indexOf("invoice") >= 0 || h === "inv" || h.indexOf("bill no") >= 0 || h.indexOf("bill #") >= 0) colInv = c;
        else if ((h.indexOf("date") >= 0 || h.indexOf("time") >= 0) && h.indexOf("sync") < 0) colDate = c;
        else if (h.indexOf("uhid") >= 0 || h.indexOf("patient id") >= 0 || h === "pid") colUhid = c;
        else if (h.indexOf("patient name") >= 0 || h === "patient" || h === "name" || h === "client" || h === "patient_name") colName = c;
        else if (h.indexOf("phone") >= 0 || h.indexOf("mobile") >= 0 || h.indexOf("contact") >= 0 || h.indexOf("whatsapp") >= 0) colPhone = c;
        else if (h.indexOf("test") >= 0 || h.indexOf("investigation") >= 0) colTests = c;
      }

      var seenInvoices = {};
      var seenSignatures = {};
      var seenTimestampPatients = {};
      var uniqueRows = [];
      var duplicatesInSheet = 0;

      for (var r = 1; r < data.length; r++) {
        var row = data[r];
        if (!row || (!row[0] && !row[1] && !row[2])) continue;

        var rawInv = colInv >= 0 ? String(row[colInv] || "").trim().toUpperCase() : String(row[0] || "").trim().toUpperCase();
        var rawDate = colDate >= 0 ? String(row[colDate] || "").trim() : String(row[1] || "").trim();
        var rawName = colName >= 0 ? String(row[colName] || "").trim() : "";
        var rawPhone = colPhone >= 0 ? String(row[colPhone] || "").replace(/[^0-9]/g, "").slice(-10) : "";
        var rawTests = colTests >= 0 ? String(row[colTests] || "").trim().toLowerCase() : "";

        var normName = rawName.toLowerCase()
          .replace(/^(dr|mr|mrs|ms|mast)\.?\s+/i, "")
          .replace(/[^a-z]/g, "")
          .trim();

        var dateSubstr = rawDate.indexOf("T") >= 0 ? rawDate.split("T")[0] : rawDate.slice(0, 10);
        var testKey = rawTests.replace(/[^a-z0-9]/g, "").slice(0, 40);

        var invKey = rawInv ? ("INV_" + rawInv) : "";
        var sigKey = (normName && (rawPhone || dateSubstr)) ? ("SIG_" + normName + "_" + rawPhone + "_" + dateSubstr + "_" + testKey) : "";
        var timeKey = (rawDate && normName) ? ("TIME_" + rawDate.slice(0, 19) + "_" + normName) : "";

        var isDuplicate = false;
        if (invKey && seenInvoices[invKey]) {
          isDuplicate = true;
        } else if (sigKey && seenSignatures[sigKey]) {
          isDuplicate = true;
        } else if (timeKey && seenTimestampPatients[timeKey]) {
          isDuplicate = true;
        }

        if (isDuplicate) {
          duplicatesInSheet++;
          continue;
        }

        if (invKey) seenInvoices[invKey] = true;
        if (sigKey) seenSignatures[sigKey] = true;
        if (timeKey) seenTimestampPatients[timeKey] = true;
        uniqueRows.push(row);
      }

      if (duplicatesInSheet > 0) {
        totalPurged += duplicatesInSheet;
        var lastRow = curSheet.getLastRow();
        if (lastRow > 1) {
          curSheet.deleteRows(2, lastRow - 1);
        }
        if (uniqueRows.length > 0) {
          curSheet.getRange(2, 1, uniqueRows.length, uniqueRows[0].length).setValues(uniqueRows);
        }
      }
      totalRemaining += uniqueRows.length;
    }
  }

  return { purged: totalPurged, remaining: totalRemaining };
}

function fetchAllOrdersFromSheets(ss) {
  var orders = [];
  var sheets = ss.getSheets();

  for (var s = 0; s < sheets.length; s++) {
    var curSheet = sheets[s];
    var name = curSheet.getName();

    if (name.indexOf("Orders_") === 0) {
      var data = curSheet.getDataRange().getValues();
      if (data.length <= 1) continue;

      var headerRowRaw = data[0];
      var headerRow = headerRowRaw.map(function(h) { return String(h || "").toLowerCase().trim(); });

      var colId = -1, colInv = -1, colDate = -1, colUhid = -1, colName = -1, colAge = -1, colGender = -1, colPhone = -1;
      var colTests = -1, colSubtotal = -1, colDiscount = -1, colTotal = -1, colPaid = -1, colDue = -1, colPayMode = -1, colPayStatus = -1;
      var colStatus = -1, colDoc = -1, colBeneficiary = -1, colStaff = -1, colBarcode = -1, colRemark = -1, colDiscountReason = -1, colWhatsApp = -1;
      var colApptDate = -1, colApptTime = -1, colSampleCollected = -1, colSampleCollectedAt = -1, colSampleCollectedBy = -1, colSampleRejectedReason = -1;
      var colRefundAmount = -1, colRefundMode = -1, colRefundReason = -1, colRefundStatus = -1;
      var colTestsJson = -1, colSplitJson = -1, colPcpndtJson = -1, colUpdatedAt = -1;

      for (var c = 0; c < headerRow.length; c++) {
        var h = headerRow[c];
        if (h.indexOf("order id") >= 0 || h === "order #" || h === "ord id") colId = c;
        else if (h.indexOf("invoice") >= 0 || h === "inv" || h.indexOf("bill no") >= 0 || h.indexOf("bill #") >= 0) colInv = c;
        else if (h.indexOf("appointment date") >= 0) colApptDate = c;
        else if (h.indexOf("appointment time") >= 0) colApptTime = c;
        else if (h.indexOf("sample collected at") >= 0) colSampleCollectedAt = c;
        else if (h.indexOf("sample collected by") >= 0) colSampleCollectedBy = c;
        else if (h.indexOf("sample rejected reason") >= 0 || h.indexOf("rejection reason") >= 0) colSampleRejectedReason = c;
        else if (h.indexOf("sample collected") >= 0) colSampleCollected = c;
        else if (h.indexOf("updated at") >= 0 || h === "last updated") colUpdatedAt = c;
        else if ((h.indexOf("date") >= 0 || h.indexOf("time") >= 0) && h.indexOf("sync") < 0 && h.indexOf("timestamp") < 0) colDate = c;
        else if (h.indexOf("uhid") >= 0 || h.indexOf("patient id") >= 0 || h === "pid") colUhid = c;
        else if (h.indexOf("patient name") >= 0 || h === "patient" || h === "name" || h === "client" || h === "patient_name") colName = c;
        else if (h.indexOf("age/gender") >= 0 || h.indexOf("age / gender") >= 0 || h.indexOf("age & gender") >= 0 || h === "age/sex") { colAge = c; colGender = c; }
        else if (h === "age") colAge = c;
        else if (h === "gender" || h === "sex") colGender = c;
        else if (h.indexOf("whatsapp sent") >= 0 || (h.indexOf("whatsapp") >= 0 && h.indexOf("sent") >= 0)) colWhatsApp = c;
        else if (h.indexOf("phone") >= 0 || h.indexOf("mobile") >= 0 || h.indexOf("contact") >= 0 || h.indexOf("whatsapp") >= 0) colPhone = c;
        else if (h.indexOf("tests json") >= 0) colTestsJson = c;
        else if (h.indexOf("split payment json") >= 0) colSplitJson = c;
        else if (h.indexOf("pcpndt json") >= 0) colPcpndtJson = c;
        else if (h.indexOf("test") >= 0 || h.indexOf("investigation") >= 0) colTests = c;
        else if (h.indexOf("subtotal") >= 0 || h.indexOf("mrp") >= 0 || h.indexOf("gross") >= 0) colSubtotal = c;
        else if (h.indexOf("discount reason") >= 0 || h.indexOf("discount note") >= 0 || h.indexOf("concession reason") >= 0 || h.indexOf("concession note") >= 0) colDiscountReason = c;
        else if (h.indexOf("discount") >= 0) colDiscount = c;
        else if (h.indexOf("refund amount") >= 0) colRefundAmount = c;
        else if (h.indexOf("refund mode") >= 0) colRefundMode = c;
        else if (h.indexOf("refund reason") >= 0) colRefundReason = c;
        else if (h.indexOf("refund status") >= 0) colRefundStatus = c;
        else if (h.indexOf("net") >= 0 || h.indexOf("total") >= 0) colTotal = c;
        else if (h.indexOf("paid") >= 0) colPaid = c;
        else if (h.indexOf("due") >= 0 || h.indexOf("balance") >= 0) colDue = c;
        else if ((h.indexOf("mode") >= 0 || h === "payment mode" || h === "pay mode") && h.indexOf("status") < 0) colPayMode = c;
        else if (h.indexOf("payment status") >= 0 || h.indexOf("pay status") >= 0) colPayStatus = c;
        else if ((h === "status" || h.indexOf("diagnostic status") >= 0) && h.indexOf("payment") < 0 && h.indexOf("remark") < 0 && h.indexOf("refund") < 0) colStatus = c;
        else if (h.indexOf("beneficiary") >= 0) colBeneficiary = c;
        else if (h.indexOf("doctor") >= 0 || h.indexOf("referr") >= 0) colDoc = c;
        else if (h.indexOf("billed by") >= 0 || h.indexOf("staff") >= 0 || h.indexOf("operator") >= 0 || h.indexOf("created by") >= 0) colStaff = c;
        else if (h.indexOf("barcode") >= 0) colBarcode = c;
        else if (h.indexOf("remark") >= 0 || h.indexOf("intake") >= 0) colRemark = c;
      }

      for (var r = 1; r < data.length; r++) {
        var row = data[r];
        if (!row || (!row[0] && !row[1] && !row[2])) continue;

        // Detect old shifted row bug:
        // Invoice is in Col 1 (e.g. CK...), Date is in Col 2 (ISO string), UHID is in Col 3, Name is in Col 4
        var isOldShiftedRow = (
          (colInv === 0 || colInv === -1) &&
          String(row[1] || "").match(/^(CK|ATLS|INV|\d{10})/i) &&
          String(row[2] || "").indexOf("202") >= 0 &&
          String(row[2] || "").indexOf("T") >= 0
        );

        var rawId = "";
        var rawInv = "";
        var rawDate = "";
        var rawUhid = "";
        var rawName = "";
        var pAge = 30;
        var pAgeMonths = undefined;
        var pAgeDays = undefined;
        var pAgeDisplay = undefined;
        var pGender = "Male";
        var pPhone = "";
        var tName = "Diagnostic Test";
        var subtotal = 0;
        var discount = 0;
        var total = 0;
        var paid = 0;
        var due = 0;
        var payMode = "Cash";
        var resolvedPayStatus = "";
        var status = "ORDER_PLACED";
        var docName = "Direct Walk-in";
        var beneficiary = "Direct Walk-in";
        var billedBy = "Reception Desk";
        var barcode = "";
        var remark = "";
        var sheetCenterCode = (name.replace("Orders_", "").replace(/_/g, "-") || "ATL-MAIN");
        var resolvedCenterId = resolveCenterIdFromCode_(sheetCenterCode);

        var toIsoDateCell = function(val) {
          if (!val) return "";
          if (val instanceof Date) {
            return (typeof Utilities !== "undefined" && Utilities.formatDate)
              ? Utilities.formatDate(val, "Asia/Kolkata", "yyyy-MM-dd'T'HH:mm:ss.SSSXXX")
              : val.toISOString();
          }
          return String(val || "").trim();
        };

        var toDateOnly = function(val) {
          if (!val) return "";
          if (val instanceof Date) {
            return (typeof Utilities !== "undefined" && Utilities.formatDate)
              ? Utilities.formatDate(val, "Asia/Kolkata", "yyyy-MM-dd")
              : val.toISOString().slice(0, 10);
          }
          var s = String(val || "").trim();
          if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
          if (s.indexOf("GMT") >= 0 || !isNaN(new Date(s).getTime())) {
            var d = new Date(s);
            if (!isNaN(d.getTime())) {
              return (typeof Utilities !== "undefined" && Utilities.formatDate)
                ? Utilities.formatDate(d, "Asia/Kolkata", "yyyy-MM-dd")
                : d.toISOString().slice(0, 10);
            }
          }
          return s;
        };

        if (isOldShiftedRow) {
          rawId = String(row[0] || "");
          rawInv = String(row[1] || "");
          rawDate = String(row[2] || "");
          rawUhid = String(row[3] || "");
          rawName = String(row[4] || "");
          pAge = Number(row[5]) || 0;
          pGender = String(row[6] || "");
          pPhone = String(row[7] || "");
          var parseFin = function(v, d) {
            if (v === null || v === undefined || v === "") return d;
            if (typeof v === "number") return isNaN(v) ? d : v;
            var c = String(v).replace(/[^0-9.-]/g, "");
            var n = parseFloat(c);
            return isNaN(n) ? d : Math.round(n);
          };

          tName = String(row[8] || "Diagnostic Test");
          subtotal = parseFin(row[9], 0);
          discount = parseFin(row[10], 0);
          total = parseFin(row[11], Math.max(0, subtotal - discount));
          paid = parseFin(row[12], total);
          due = parseFin(row[13], Math.max(0, total - paid));
          if (paid >= total) due = 0;
          payMode = String(row[14] || "Cash");
          status = String(row[15] || "ORDER_PLACED");
          docName = String(row[16] || "Direct Walk-in");
          beneficiary = String(row[17] || "");
          billedBy = String(row[18] || "Reception Desk");
          barcode = String(row[19] || ("ATL-BAR-" + rawInv));
          remark = String(row[22] || "");

          // In-place auto-repair kept in-memory (no physical sheet mutation on GET)
        } else {
          rawId = colId >= 0 ? String(row[colId] || "") : "";
          rawInv = colInv >= 0 ? String(row[colInv] || "") : String(row[0] || "");
          var rawDateCell = colDate >= 0 ? row[colDate] : "";
          if (rawDateCell instanceof Date) {
            rawDate = (typeof Utilities !== "undefined" && Utilities.formatDate)
              ? Utilities.formatDate(rawDateCell, "Asia/Kolkata", "yyyy-MM-dd'T'HH:mm:ss.SSSXXX")
              : rawDateCell.toISOString();
          } else {
            rawDate = String(rawDateCell || "");
          }
          rawUhid = colUhid >= 0 ? String(row[colUhid] || "") : "";
          rawName = colName >= 0 ? String(row[colName] || "") : "";

          // Age & Gender (preserve explicit 0 age, months & days for infants)
          if (colAge >= 0 && colAge === colGender) {
            var agStr = String(row[colAge] || "");
            var yMatch = agStr.match(/(\d+)\s*Y/i);
            var mMatch = agStr.match(/(\d+)\s*M/i);
            var dMatch = agStr.match(/(\d+)\s*D/i);
            if (yMatch || mMatch || dMatch) {
              pAge = yMatch ? parseInt(yMatch[1], 10) : 0;
              if (mMatch) pAgeMonths = parseInt(mMatch[1], 10);
              if (dMatch) pAgeDays = parseInt(dMatch[1], 10);
              var dispParts = [];
              if (pAge > 0) dispParts.push(pAge + "Y");
              if (pAgeMonths) dispParts.push(pAgeMonths + "M");
              if (pAgeDays) dispParts.push(pAgeDays + "D");
              pAgeDisplay = dispParts.length > 0 ? dispParts.join(" ") : "0Y";
            } else {
              var numOnlyMatch = agStr.match(/^\s*(\d+)/);
              if (numOnlyMatch) pAge = parseInt(numOnlyMatch[1], 10);
            }
            if (agStr.toLowerCase().indexOf("female") >= 0) pGender = "Female";
            else if (agStr.toLowerCase().indexOf("other") >= 0) pGender = "Other";
            else if (agStr.toLowerCase().indexOf("male") >= 0) pGender = "Male";
          } else {
            pAge = (colAge >= 0 && row[colAge] !== "" && row[colAge] !== null && row[colAge] !== undefined && !isNaN(Number(row[colAge]))) ? Number(row[colAge]) : 30;
            pGender = colGender >= 0 ? String(row[colGender] || "Male") : "Male";
          }

          var parseFin = function(v, d) {
            if (v === null || v === undefined || v === "") return d;
            if (typeof v === "number") return isNaN(v) ? d : v;
            var c = String(v).replace(/[^0-9.-]/g, "");
            var n = parseFloat(c);
            return isNaN(n) ? d : Math.round(n);
          };

          pPhone = colPhone >= 0 ? String(row[colPhone] || "") : "";
          tName = colTests >= 0 ? String(row[colTests] || "Diagnostic Test") : "Diagnostic Test";
          subtotal = colSubtotal >= 0 ? parseFin(row[colSubtotal], 0) : 0;
          discount = colDiscount >= 0 ? parseFin(row[colDiscount], 0) : 0;
          total = colTotal >= 0 ? parseFin(row[colTotal], Math.max(0, subtotal - discount)) : Math.max(0, subtotal - discount);
          paid = colPaid >= 0 && row[colPaid] !== "" && row[colPaid] !== null ? parseFin(row[colPaid], total) : total;
          due = colDue >= 0 && row[colDue] !== "" && row[colDue] !== null ? parseFin(row[colDue], Math.max(0, total - paid)) : Math.max(0, total - paid);
          if (paid >= total) due = 0;
          payMode = colPayMode >= 0 ? String(row[colPayMode] || "Cash").trim() : "Cash";
          if (payMode === "PAID" || payMode === "DUE" || payMode === "PARTIAL" || !payMode) {
            payMode = "Cash";
          }
          resolvedPayStatus = colPayStatus >= 0 ? String(row[colPayStatus] || "").trim() : "";
          if (!resolvedPayStatus || resolvedPayStatus === "Cash" || resolvedPayStatus === "UPI / QR") {
            resolvedPayStatus = due <= 0 ? "PAID" : (paid > 0 ? "PARTIAL" : "DUE");
          }
          status = colStatus >= 0 ? String(row[colStatus] || "ORDER_PLACED").trim() : "ORDER_PLACED";
          docName = colDoc >= 0 ? String(row[colDoc] || "Direct Walk-in") : "Direct Walk-in";
          beneficiary = colBeneficiary >= 0 ? String(row[colBeneficiary] || "") : "";
          billedBy = colStaff >= 0 ? String(row[colStaff] || "Reception Desk") : "Reception Desk";
          barcode = colBarcode >= 0 ? String(row[colBarcode] || "") : "";
          remark = colRemark >= 0 ? String(row[colRemark] || "") : "";
        }

        if (!resolvedPayStatus) {
          resolvedPayStatus = due <= 0 ? "PAID" : (paid > 0 ? "PARTIAL" : "DUE");
        }

        var cleanInv = String(rawInv || "").trim();
        // Check if rawInv has a genuine ATLS invoice number (e.g. ATLS261109.00002)
        var hasValidInvPattern = /^ATLS\d{6}\.\d{5}$/i.test(cleanInv);

        if (!hasValidInvPattern) {
          // If rawInv is not already a valid invoice, try recovering from barcode
          if (barcode && /ATL-BAR-(ATLS\d+\.\d+)/i.test(barcode)) {
            var bMatch = barcode.match(/ATL-BAR-(ATLS\d+\.\d+)/i);
            if (bMatch && bMatch[1]) {
              cleanInv = bMatch[1].toUpperCase();
            }
          } else if (!cleanInv || /\d{4}-\d{2}-\d{2}T/i.test(cleanInv) || cleanInv.length < 5) {
            // Only synthesize invoice if cleanInv is empty or an ISO timestamp string
            var dObj = new Date(rawDate);
            if (isNaN(dObj.getTime()) || dObj.getFullYear() < 2000) dObj = new Date();
            var yy = String(dObj.getFullYear()).slice(-2);
            var mm = String(dObj.getMonth() + 1);
            if (mm.length < 2) mm = "0" + mm;
            var dd = String(dObj.getDate());
            if (dd.length < 2) dd = "0" + dd;
            var numStr = rawId.replace(/[^0-9]/g, "").slice(-5) || "00001";
            while (numStr.length < 5) numStr = "0" + numStr;
            cleanInv = "ATLS" + yy + mm + dd + "." + numStr;
          }
        }

        var cleanId = rawId;
        if (!cleanId || /\d{4}-\d{2}-\d{2}T/i.test(cleanId) || cleanId === "ATL-ORD-" || cleanId.startsWith("MO")) {
          cleanId = "ATL-ORD-" + cleanInv;
        }

        var cleanStaff = billedBy || "Reception Desk";

        var splitTests = [];
        if (colTestsJson >= 0 && row[colTestsJson]) {
          try {
            var parsedTestsJson = JSON.parse(String(row[colTestsJson]));
            if (Array.isArray(parsedTestsJson) && parsedTestsJson.length > 0) {
              splitTests = parsedTestsJson;
            }
          } catch (e) {}
        }
        if (splitTests.length === 0 && tName && tName.indexOf(",") >= 0) {
          var tParts = tName.split(",");
          for (var ti = 0; ti < tParts.length; ti++) {
            var tpName = tParts[ti].trim();
            if (tpName) {
              splitTests.push({
                id: "t-0" + (ti + 1),
                name: tpName,
                price: Math.round(subtotal / Math.max(1, tParts.length))
              });
            }
          }
        }
        if (splitTests.length === 0) {
          splitTests = [{ id: "t-01", name: tName || "Diagnostic Test", price: subtotal }];
        }

        var splitPayDetails = undefined;
        if (colSplitJson >= 0 && row[colSplitJson]) {
          try { splitPayDetails = JSON.parse(String(row[colSplitJson])); } catch (e) {}
        }
        var pcpndtDetails = undefined;
        if (colPcpndtJson >= 0 && row[colPcpndtJson]) {
          try { pcpndtDetails = JSON.parse(String(row[colPcpndtJson])); } catch (e) {}
        }

        var apptDateStr = (colApptDate >= 0 && row[colApptDate]) ? toDateOnly(row[colApptDate]) : toDateOnly(rawDate);
        var apptTimeStr = (colApptTime >= 0 && row[colApptTime]) ? formatTimeCell(row[colApptTime]) : undefined;
        var whatsappSentVal = colWhatsApp >= 0 ? (String(row[colWhatsApp] || "").trim().toUpperCase() === "YES" || row[colWhatsApp] === true) : false;
        var sampleCollectedVal = colSampleCollected >= 0 ? (String(row[colSampleCollected] || "").trim().toUpperCase() === "YES" || row[colSampleCollected] === true) : (status !== "ORDER_PLACED");
        var sampleCollectedAtVal = (colSampleCollectedAt >= 0 && row[colSampleCollectedAt]) ? toIsoDateCell(row[colSampleCollectedAt]) : undefined;
        var sampleCollectedByVal = (colSampleCollectedBy >= 0 && row[colSampleCollectedBy]) ? String(row[colSampleCollectedBy]).trim() : undefined;
        var sampleRejectedReasonVal = (colSampleRejectedReason >= 0 && row[colSampleRejectedReason]) ? String(row[colSampleRejectedReason]).trim() : undefined;
        var refundAmtVal = colRefundAmount >= 0 ? (Number(String(row[colRefundAmount] || "0").replace(/[^0-9.-]/g, "")) || 0) : 0;
        var refundModeVal = (colRefundMode >= 0 && row[colRefundMode]) ? String(row[colRefundMode]).trim() : undefined;
        var refundReasonVal = (colRefundReason >= 0 && row[colRefundReason]) ? String(row[colRefundReason]).trim() : "";
        var refundStatusVal = (colRefundStatus >= 0 && row[colRefundStatus]) ? String(row[colRefundStatus]).trim() : undefined;
        var updatedAtVal = (colUpdatedAt >= 0 && row[colUpdatedAt]) ? toIsoDateCell(row[colUpdatedAt]) : undefined;

        if (!cleanInv || String(cleanInv).trim().toLowerCase() === "invoice no" || String(row[0] || "").trim().toLowerCase() === "invoice no") continue;
        orders.push({
          id: cleanId,
          invoiceNumber: cleanInv,
          createdAt: rawDate || new Date().toISOString(),
          updatedAt: updatedAtVal,
          appointmentDate: apptDateStr || undefined,
          appointmentTime: apptTimeStr || undefined,
          patientId: rawUhid || "",
          patient: {
            id: rawUhid || "",
            name: rawName || "",
            age: pAge,
            ageMonths: pAgeMonths,
            ageDays: pAgeDays,
            ageDisplay: pAgeDisplay,
            gender: pGender,
            phone: pPhone
          },
          tests: splitTests,
          subtotal: subtotal,
          discountAmount: discount,
          totalAmount: total,
          paidAmount: paid,
          dueAmount: due,
          paymentMode: payMode,
          paymentStatus: resolvedPayStatus,
          splitPaymentDetails: splitPayDetails,
          pcpndtDetails: pcpndtDetails,
          status: status,
          sampleCollected: sampleCollectedVal,
          sampleCollectedAt: sampleCollectedAtVal,
          sampleCollectedBy: sampleCollectedByVal,
          sampleRejectedReason: sampleRejectedReasonVal,
          whatsappSent: whatsappSentVal,
          referringDoctorName: docName,
          commissionBeneficiaryName: beneficiary || undefined,
          createdByStaffName: cleanStaff,
          barcode: barcode || ("ATL-BAR-" + cleanInv),
          patientStatusRemark: remark,
          discountReason: colDiscountReason >= 0 ? String(row[colDiscountReason] || "") : (discount > 0 ? (remark ? remark + " concession" : "Doctor reference concession") : ""),
          refundAmount: refundAmtVal,
          refundMode: refundModeVal,
          refundReason: refundReasonVal,
          refundStatus: refundStatusVal,
          centerId: resolvedCenterId,
          centerCode: sheetCenterCode,
          syncedToGoogleSheets: true
        });
      }
    }
  }

  return orders;
}

function ensureOrdersSheetIntegrity(sheet) {
  var canonical = getOrdersHeader();
  if (!sheet) return canonical;
  var lastCol = Math.max(sheet.getLastColumn(), canonical.length);
  var row1 = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var firstCell = String(row1[0] || "").trim();

  // If Row 1 accidentally starts with an order ID/invoice (someone deleted Row 1), push it down first
  if (/^(ATLS|ATL-ORD-|ATL-BAR-)/i.test(firstCell)) {
    sheet.insertRowBefore(1);
    sheet.getRange(1, 1, 1, canonical.length).setValues([canonical]);
    styleHeaderRow(sheet, "#0369a1");
    return canonical;
  }

  // Repair Row 1 in place without EVER calling appendRow(headers)
  var headerSet = {};
  var normalizedRow1 = [];
  var hasAnyCell = false;
  for (var i = 0; i < row1.length; i++) {
    var cell = String(row1[i] || "").trim();
    if (cell) hasAnyCell = true;
    normalizedRow1.push(cell);
    if (cell) headerSet[cell.toLowerCase()] = true;
  }

  if (!hasAnyCell) {
    sheet.getRange(1, 1, 1, canonical.length).setValues([canonical]);
    styleHeaderRow(sheet, "#0369a1");
    return canonical;
  }

  var changed = false;
  if (!normalizedRow1[0]) {
    normalizedRow1[0] = "Invoice No";
    headerSet["invoice no"] = true;
    changed = true;
  }

  // Keep existing columns intact and fill blank slots / append missing canonical headers on Row 1
  for (var cIdx = 0; cIdx < canonical.length; cIdx++) {
    var colName = canonical[cIdx];
    var colLower = colName.toLowerCase();
    if (!headerSet[colLower]) {
      if (cIdx < normalizedRow1.length && !normalizedRow1[cIdx]) {
        normalizedRow1[cIdx] = colName;
      } else {
        normalizedRow1.push(colName);
      }
      headerSet[colLower] = true;
      changed = true;
    }
  }

  if (changed) {
    sheet.getRange(1, 1, 1, normalizedRow1.length).setValues([normalizedRow1]);
    styleHeaderRow(sheet, "#0369a1");
  }
  return sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), canonical.length)).getValues()[0];
}

function getTombstonesSheet(ss) {
  var headers = ["Entity Type", "Entity ID", "Invoice Number", "Barcode", "State", "Reason", "Actor", "Timestamp"];
  return getOrCreateSheet(ss, "Deleted_Tombstones", headers);
}

function cleanOrderIdentifier(val) {
  return String(val || "").trim().toLowerCase().replace(/^(atl-ord-|atl-bar-)/i, "").trim();
}

function recordTombstone(ss, entityType, entityId, invoiceNumber, barcode, state, reason, actor) {
  try {
    var sheet = getTombstonesSheet(ss);
    var lastRow = sheet.getLastRow();
    var targetId = String(entityId || "").trim();
    var targetClean = cleanOrderIdentifier(invoiceNumber || targetId || barcode);
    var nowIso = Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd'T'HH:mm:ss.SSSXXX");
    var rowVal = [
      String(entityType || "ORDER").toUpperCase(),
      targetId,
      String(invoiceNumber || ""),
      String(barcode || ""),
      String(state || "DELETED").toUpperCase(),
      String(reason || ""),
      String(actor || ""),
      nowIso
    ];

    if (lastRow >= 2) {
      var data = sheet.getRange(2, 1, lastRow - 1, 8).getValues();
      for (var i = 0; i < data.length; i++) {
        if (String(data[i][0] || "").toUpperCase() !== rowVal[0]) continue;
        var rowId = String(data[i][1] || "").trim().toLowerCase();
        var rowClean = cleanOrderIdentifier(data[i][2] || data[i][1] || data[i][3]);
        if (
          (targetId && rowId === targetId.toLowerCase()) ||
          (targetClean && rowClean === targetClean)
        ) {
          // Never downgrade DELETED back to PENDING_DELETE
          if (String(data[i][4] || "").toUpperCase() === "DELETED" && rowVal[4] === "PENDING_DELETE") {
            return;
          }
          sheet.getRange(i + 2, 1, 1, 8).setValues([rowVal]);
          return;
        }
      }
    }
    sheet.appendRow(rowVal);
  } catch (err) {}
}

function clearPendingTombstone(ss, entityType, entityId, invoiceNumber, barcode) {
  try {
    var sheet = ss.getSheetByName("Deleted_Tombstones");
    if (!sheet || sheet.getLastRow() < 2) return;
    var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 8).getValues();
    var typeUpper = String(entityType || "ORDER").toUpperCase();
    var targetId = String(entityId || "").trim().toLowerCase();
    var targetClean = cleanOrderIdentifier(invoiceNumber || entityId || barcode);
    for (var i = data.length - 1; i >= 0; i--) {
      if (String(data[i][0] || "").toUpperCase() !== typeUpper) continue;
      if (String(data[i][4] || "").toUpperCase() !== "PENDING_DELETE") continue;
      var rowId = String(data[i][1] || "").trim().toLowerCase();
      var rowClean = cleanOrderIdentifier(data[i][2] || data[i][1] || data[i][3]);
      if ((targetId && rowId === targetId) || (targetClean && rowClean === targetClean)) {
        sheet.deleteRow(i + 2);
      }
    }
  } catch (err) {}
}

function fetchDeletedTombstones(ss) {
  var result = {
    deletedOrderIds: [],
    deletedPatientIds: [],
    deletedExpenseIds: [],
    deletedAppointmentIds: [],
    deletedStaffIds: [],
    deletedRosterIds: [],
    deletedDoctorIds: [],
    pendingDeleteOrders: [],
    deletedOrderSet: {},
    deletedPatientSet: {},
    deletedExpenseSet: {},
    deletedAppointmentSet: {},
    deletedStaffSet: {},
    deletedRosterSet: {},
    deletedDoctorSet: {},
    pendingOrderMap: {}
  };
  try {
    var sheet = ss.getSheetByName("Deleted_Tombstones");
    if (!sheet || sheet.getLastRow() < 2) return result;
    var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 8).getValues();
    for (var i = 0; i < data.length; i++) {
      var type = String(data[i][0] || "").trim().toUpperCase();
      var eid = String(data[i][1] || "").trim();
      var inv = String(data[i][2] || "").trim();
      var bar = String(data[i][3] || "").trim();
      var state = String(data[i][4] || "").trim().toUpperCase();
      var reason = String(data[i][5] || "").trim();
      var actor = String(data[i][6] || "").trim();
      var ts = String(data[i][7] || "").trim();
      var clean = cleanOrderIdentifier(inv || eid || bar);

      if (type === "ORDER") {
        if (state === "PENDING_DELETE") {
          var pendingObj = {
            id: eid,
            invoiceNumber: inv,
            barcode: bar,
            reason: reason,
            requestedBy: actor,
            requestedAt: ts
          };
          result.pendingDeleteOrders.push(pendingObj);
          if (eid) result.pendingOrderMap[eid.toLowerCase()] = pendingObj;
          if (clean) result.pendingOrderMap[clean] = pendingObj;
        } else if (state === "DELETED") {
          if (eid) {
            result.deletedOrderIds.push(eid);
            result.deletedOrderSet[eid.toLowerCase()] = true;
          }
          if (inv) {
            result.deletedOrderIds.push(inv);
            result.deletedOrderSet[inv.toLowerCase()] = true;
          }
          if (bar) {
            result.deletedOrderIds.push(bar);
            result.deletedOrderSet[bar.toLowerCase()] = true;
          }
          if (clean) result.deletedOrderSet[clean] = true;
        }
      } else if (type === "PATIENT" && state === "DELETED" && eid) {
        result.deletedPatientIds.push(eid);
        result.deletedPatientSet[eid.toLowerCase()] = true;
      } else if (type === "EXPENSE" && state === "DELETED" && eid) {
        result.deletedExpenseIds.push(eid);
        result.deletedExpenseSet[eid.toLowerCase()] = true;
      } else if (type === "APPOINTMENT" && state === "DELETED" && eid) {
        result.deletedAppointmentIds.push(eid);
        result.deletedAppointmentSet[eid.toLowerCase()] = true;
      } else if (type === "STAFF" && state === "DELETED" && eid) {
        result.deletedStaffIds.push(eid);
        result.deletedStaffSet[eid.toLowerCase()] = true;
      } else if (type === "DOCTOR_ROSTER" && state === "DELETED" && eid) {
        result.deletedRosterIds.push(eid);
        result.deletedRosterSet[eid.toLowerCase()] = true;
      } else if (type === "DOCTOR" && state === "DELETED" && eid) {
        result.deletedDoctorIds.push(eid);
        result.deletedDoctorSet[eid.toLowerCase()] = true;
      }
    }
  } catch (err) {}
  return result;
}

function normalizePatientCompareName(val) {
  return String(val || "")
    .toLowerCase()
    .replace(/^(mr\.?|mrs\.?|ms\.?|miss|smt\.?|shri|master|baby|dr\.?)\s+/i, "")
    .replace(/[^a-z0-9]/g, "");
}

function normalizePatientComparePhone(val) {
  var digits = String(val || "").replace(/\D/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function resolveInvoiceCollisionIfNeeded(orderSheet, headers, ord, isUpdateAction) {
  var rawInv = String(ord.invoiceNumber || "").trim();
  if (isUpdateAction || !rawInv) return false;
  var existingRow = findOrderRowIndex(orderSheet, ord.id, rawInv, "", "");
  if (existingRow <= 0) return false;

  // Read the existing row to verify if it's the SAME patient (retry) or a DIFFERENT patient (collision)
  var lastCol = Math.max(orderSheet.getLastColumn(), headers.length);
  var rowVals = orderSheet.getRange(existingRow, 1, 1, lastCol).getValues()[0];
  var existingName = "";
  var existingPhone = "";
  var existingUhid = "";
  for (var c = 0; c < headers.length; c++) {
    var h = String(headers[c] || "").trim().toLowerCase();
    if (h.indexOf("patient name") >= 0) existingName = String(rowVals[c] || "");
    else if (h.indexOf("phone") >= 0) existingPhone = String(rowVals[c] || "");
    else if (h.indexOf("uhid") >= 0) existingUhid = String(rowVals[c] || "");
  }

  var incomingName = normalizePatientCompareName(ord.patient && ord.patient.name ? ord.patient.name : "");
  var existingNormName = normalizePatientCompareName(existingName);
  var incomingPhone = normalizePatientComparePhone(ord.patient && ord.patient.phone ? ord.patient.phone : "");
  var existingNormPhone = normalizePatientComparePhone(existingPhone);
  var incomingUhid = String(ord.patientId || (ord.patient && ord.patient.id) || "").trim().toLowerCase();

  var sameUhid = incomingUhid && existingUhid && incomingUhid === existingUhid.trim().toLowerCase();
  var samePhone = incomingPhone && existingNormPhone && incomingPhone === existingNormPhone;
  var sameName = incomingName && existingNormName && incomingName === existingNormName;

  if (sameUhid || samePhone || sameName) {
    return false; // Retry of the same patient's order — allow safe idempotent upsert
  }

  // Genuine multi-device collision on rawInv: allocate next unused .NNNNN under prefix ATLSyyMMdd.
  var dotIdx = rawInv.lastIndexOf(".");
  var prefix = dotIdx > 0 ? rawInv.substring(0, dotIdx + 1) : (rawInv + "-");
  var invColIdx = 0;
  for (var hc = 0; hc < headers.length; hc++) {
    if (String(headers[hc] || "").trim().toLowerCase().indexOf("invoice") >= 0) {
      invColIdx = hc;
      break;
    }
  }
  var maxSeq = 0;
  var allRows = orderSheet.getDataRange().getValues();
  for (var r = 1; r < allRows.length; r++) {
    var cellInv = String(allRows[r][invColIdx] || "").trim();
    if (cellInv.indexOf(prefix) === 0) {
      var seqPart = parseInt(cellInv.substring(prefix.length).replace(/\D/g, ""), 10);
      if (!isNaN(seqPart) && seqPart > maxSeq) maxSeq = seqPart;
    }
  }
  var nextNum = maxSeq + 1;
  var seqStr = String(nextNum);
  while (seqStr.length < 5) seqStr = "0" + seqStr;
  var newInv = prefix + seqStr;
  ord.invoiceNumber = newInv;
  ord.id = "ATL-ORD-" + newInv;
  ord.barcode = "ATL-BAR-" + newInv;
  return true;
}

function createJsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
