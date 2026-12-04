import React, { Suspense, lazy } from 'react';
import { DiagnosticProvider, useDiagnostic } from './context/DiagnosticContext';
import { Header } from './components/common/Header';
import { LoginScreen } from './components/auth/LoginScreen';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const AdminDashboard = lazy(() =>
  import('./components/admin/AdminDashboard').then(m => ({ default: m.AdminDashboard }))
);
const ReceptionPortal = lazy(() =>
  import('./components/reception/ReceptionPortal').then(m => ({ default: m.ReceptionPortal }))
);
const DoctorWorkstation = lazy(() =>
  import('./components/doctor/DoctorWorkstation').then(m => ({ default: m.DoctorWorkstation }))
);
const ReferringDoctorPortal = lazy(() =>
  import('./components/referral/ReferringDoctorPortal').then(m => ({ default: m.ReferringDoctorPortal }))
);
const PatientPortal = lazy(() => import('./components/patient/PatientPortal'));

const PortalLoadingFallback: React.FC = () => (
  <div className="min-h-[50vh] flex items-center justify-center p-8">
    <div className="flex flex-col items-center gap-3">
      <div className="w-8 h-8 rounded-full border-4 border-sky-200 border-t-sky-600 animate-spin" />
      <p className="text-xs font-bold text-slate-500">Loading workstation module...</p>
    </div>
  </div>
);

const MainContent: React.FC = () => {
  const {
    isAuthenticated,
    currentRole,
    selectedCenter,
    isOnline,
    isInitialCloudLoading,
    initialCloudError,
    unsyncedOrdersCount,
    syncOfflineQueue,
    pullOrdersFromGoogleSheets
  } = useDiagnostic();

  if (!isAuthenticated) {
    return (
      <ErrorBoundary fallbackTitle="Authentication Screen Error">
        <LoginScreen />
      </ErrorBoundary>
    );
  }

  return (
    <div className="min-h-screen bg-[#f0f4f8] text-slate-800 flex flex-col font-sans selection:bg-sky-500 selection:text-white">
      {/* Top Header with Profile, Role Switcher, Sync Status & Logout */}
      <Header />

      {/* Initial Cloud Load / Error Status Banner */}
      {currentRole !== 'PATIENT' && (isInitialCloudLoading || initialCloudError) && (
        <div
          role="status"
          className={`border-b px-4 py-2.5 text-xs font-semibold flex flex-wrap items-center justify-between gap-2 ${
            initialCloudError
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-sky-50 border-sky-200 text-sky-900'
          }`}
        >
          <span className="flex items-center gap-2">
            {!initialCloudError && (
              <span className="inline-block w-3.5 h-3.5 border-2 border-sky-600 border-t-transparent rounded-full animate-spin" />
            )}
            {initialCloudError
              ? `Could not load records from Google Sheets: ${initialCloudError}`
              : 'Loading live records from Google Sheets...'}
          </span>
          {initialCloudError && (
            <button
              type="button"
              onClick={() => pullOrdersFromGoogleSheets(true).catch(() => {})}
              className="px-3 py-1 rounded-lg bg-white border border-rose-300 hover:bg-rose-100 text-rose-800 text-[11px] font-bold cursor-pointer transition-colors"
            >
              Retry Load
            </button>
          )}
        </div>
      )}

      {/* Non-blocking Offline / Pending Queue Banner */}
      {(!isOnline || unsyncedOrdersCount > 0) && (
        <div
          role="status"
          className={`border-b px-4 py-2 text-xs font-semibold flex flex-wrap items-center justify-between gap-2 ${
            !isOnline
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-sky-50 border-sky-200 text-sky-900'
          }`}
        >
          <span>
            {!isOnline
              ? `Offline Queue Mode Active — Changes are saved locally (${unsyncedOrdersCount} pending record${unsyncedOrdersCount === 1 ? '' : 's'}) and will sync automatically when connected.`
              : `${unsyncedOrdersCount} local record${unsyncedOrdersCount === 1 ? '' : 's'} queued for Google Sheets verification.`}
          </span>
          <button
            type="button"
            onClick={() => {
              if (navigator.onLine) {
                syncOfflineQueue().then(() => pullOrdersFromGoogleSheets(true)).catch(() => {});
              }
            }}
            className="px-3 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-[11px] font-bold cursor-pointer transition-colors"
          >
            Sync Now
          </button>
        </div>
      )}

      {/* Main Role Workstation Area */}
      <main className="flex-1 w-full max-w-[99vw] 2xl:max-w-full mx-auto px-2 sm:px-4 lg:px-6 py-4 sm:py-5">
        <ErrorBoundary fallbackTitle="Workstation Render Error">
          <Suspense fallback={<PortalLoadingFallback />}>
            {(currentRole === 'SUPER_ADMIN' || currentRole === 'CENTER_MANAGER') && <AdminDashboard />}
            {currentRole === 'RECEPTIONIST' && <ReceptionPortal />}
            {(currentRole === 'DIAGNOSTIC_DOCTOR' || currentRole === 'LAB_TECHNICIAN') && <DoctorWorkstation />}
            {currentRole === 'REFERRING_DOCTOR' && <ReferringDoctorPortal />}
            {currentRole === 'PATIENT' && <PatientPortal />}
          </Suspense>
        </ErrorBoundary>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-3.5 mt-8 text-xs text-slate-500 shadow-xs">
        <div className="w-full max-w-[99vw] 2xl:max-w-full mx-auto px-2 sm:px-4 lg:px-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className={`w-2.5 h-2.5 rounded-full ${isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
            <span className="font-bold text-slate-700">Atlas Diagnostics Center</span>
            <span>•</span>
            <span>Center: <strong className="text-sky-700">{selectedCenter.name}</strong></span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 text-slate-500 font-medium">
            <span>Advanced Automated Diagnostic Lab</span>
            <span>•</span>
            <span>AERB Radiology Verified</span>
            <span>•</span>
            <span>ABDM Integrated</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export function App() {
  return (
    <DiagnosticProvider>
      <MainContent />
    </DiagnosticProvider>
  );
}

export default App;
