import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Stethoscope,
  FileEdit,
  CheckCircle2,
  Sparkles,
  Upload,
  Cpu,
  Layers,
  FileCheck,
  Search,
  AlertCircle,
  Eye,
  RotateCcw,
  Save,
  ShieldCheck,
  ExternalLink,
  ChevronRight,
  UserCheck,
  Lock,
  Scissors,
  FlaskConical,
  Droplets,
  X,
  QrCode,
  AlertTriangle,
  Clock
} from 'lucide-react';
import { useDiagnostic } from '../../context/DiagnosticContext';
import { CLINICAL_TEMPLATES, findTemplateForTest } from '../../data/templates';
import { DiagnosticOrder, DiagnosticReport } from '../../types';
import { ReportPrintView } from '../common/ReportPrintView';
import { PdfCropTranscribeModal } from '../common/PdfCropTranscribeModal';
import { BarcodeSlipModal } from '../common/BarcodeSlipModal';
import { DateRangeFilter, DatePresetType, isDateInSelectedRange } from '../common/DateRangeFilter';
import { WordStyleReportEditor } from './WordStyleReportEditor';
import { stripHtmlToText } from '../../utils/htmlSanitizer';
import { formatPatientAgeDisplay } from '../../utils/dateUtils';
import {
  getStructuredPanelForTest,
  evaluateParameterFlag,
  buildStructuredHtmlTable,
  calculateTatStatus,
  StructuredParameterValue
} from '../../utils/pathologyEngine';

export interface AvailableDoctorItem {
  id: string;
  name: string;
  qualification: string;
  specialty: string;
  regNo: string;
}

export const AVAILABLE_DOCTORS: AvailableDoctorItem[] = [
  {
    id: 'doc-rekha',
    name: 'Dr. Rekha Khanna',
    qualification: 'MBBS MD Radiodiagnosis',
    specialty: 'MBBS MD Radiodiagnosis',
    regNo: 'MP 13663'
  },
  {
    id: 'doc-nivedita',
    name: 'Dr. Nivedita Prajapati',
    qualification: 'MBBS MD Radiodiagnosis',
    specialty: 'MBBS MD Radiodiagnosis',
    regNo: 'MP 27139'
  },
  {
    id: 'doc-shruti',
    name: 'Dr. Shruti Kuchariya',
    qualification: 'MBBS MD Radiodiagnosis',
    specialty: 'MBBS MD Radiodiagnosis',
    regNo: 'MP 30138'
  },
  {
    id: 'doc-bhavna-path',
    name: 'Dr. Bhavna Singhal',
    qualification: 'MBBS MD Pathology',
    specialty: 'Consultant Pathologist',
    regNo: 'MPMC / 58492 / 2018'
  }
];

export const DoctorWorkstation: React.FC = () => {
  const {
    orders,
    reports,
    tests,
    staff,
    selectedCenter,
    currentStaff,
    currentUser,
    currentRole,
    hasPermission,
    getReportsByOrderId,
    saveReportDraft,
    authorizeReport,
    amendReport,
    markSampleCollected,
    rejectSample,
  } = useDiagnostic();

  const canAuthorize = hasPermission('canAuthorizeReports');
  const isLabTech = currentRole === 'LAB_TECHNICIAN' || currentStaff?.role === 'Lab Technician' || currentUser?.designation === 'Lab Technician';

  // Active selected order & test for reporting
  const [selectedOrderId, setSelectedOrderId] = useState<string>(orders[0]?.id || '');
  const [selectedTestId, setSelectedTestId] = useState<string>('');
  const [filterModality, setFilterModality] = useState<'ALL' | 'Radiology' | 'Pathology' | 'OVERDUE'>(() => {
    return (currentRole === 'LAB_TECHNICIAN' || currentStaff?.role === 'Lab Technician') ? 'Pathology' : 'ALL';
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [docDateRange, setDocDateRange] = useState<DatePresetType>('ALL');
  const [docStartDate, setDocStartDate] = useState<string>('');
  const [docEndDate, setDocEndDate] = useState<string>('');

  // Editor states
  const [editorContent, setEditorContent] = useState<string>('');
  const [impression, setImpression] = useState<string>('');
  const [recommendations, setRecommendations] = useState<string>('');
  const [selectedDoctorName, setSelectedDoctorName] = useState<string>(AVAILABLE_DOCTORS[0].name);
  const [selectedDoctorSpecialty, setSelectedDoctorSpecialty] = useState<string>(AVAILABLE_DOCTORS[0].qualification);
  const [selectedDoctorRegNo, setSelectedDoctorRegNo] = useState<string>(AVAILABLE_DOCTORS[0].regNo);
  const [editorFontSize, setEditorFontSize] = useState<number>(() => {
    const s = localStorage.getItem('atlas_editor_font_size') || localStorage.getItem('atlas_report_font_size');
    const n = s ? Number(s) : NaN;
    return (!isNaN(n) && n >= 10 && n <= 32) ? n : 15;
  });
  const [editorLineHeight, setEditorLineHeight] = useState<number>(() => {
    const s = localStorage.getItem('atlas_editor_line_height');
    const n = s ? Number(s) : NaN;
    return (!isNaN(n) && n >= 1.0 && n <= 2.0) ? n : 1.2;
  });

  const loadedReportKeyRef = useRef<string>('');
  const editorContentRef = useRef<string>('');

  const [previewReport, setPreviewReport] = useState<DiagnosticReport | null>(null);
  const [isSimulatingAnalyzer, setIsSimulatingAnalyzer] = useState(false);
  const [isPdfCropModalOpen, setIsPdfCropModalOpen] = useState(false);
  const [showBarcodeModal, setShowBarcodeModal] = useState(false);
  const [showRejectSampleModal, setShowRejectSampleModal] = useState(false);
  const [rejectSampleReason, setRejectSampleReason] = useState('');
  const [showAmendModal, setShowAmendModal] = useState(false);
  const [amendmentReason, setAmendmentReason] = useState('');
  const [amendmentImpression, setAmendmentImpression] = useState('');
  const [amendmentHtml, setAmendmentHtml] = useState('');
  const [showResetTemplateConfirm, setShowResetTemplateConfirm] = useState(false);
  const [structuredPanelRows, setStructuredPanelRows] = useState<StructuredParameterValue[]>([]);
  const [showStructuredGrid, setShowStructuredGrid] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Template Searcher state
  const [templateSearchQuery, setTemplateSearchQuery] = useState('');
  const [templateCategoryFilter, setTemplateCategoryFilter] = useState<'ALL' | 'Pathology' | 'Radiology' | 'Cardiology'>('ALL');
  const [isTemplatePickerOpen, setIsTemplatePickerOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem('atlas_editor_font_size', String(editorFontSize));
    localStorage.setItem('atlas_report_font_size', String(editorFontSize));
  }, [editorFontSize]);

  useEffect(() => {
    localStorage.setItem('atlas_editor_line_height', String(editorLineHeight));
  }, [editorLineHeight]);

  const activeOrder = orders.find(o => o.id === selectedOrderId);

  // Auto select first order if none selected or if previous order removed
  useEffect(() => {
    if ((!selectedOrderId || !activeOrder) && orders.length > 0) {
      setSelectedOrderId(orders[0].id);
    }
  }, [orders, selectedOrderId, activeOrder]);

  useEffect(() => {
    if (activeOrder && activeOrder.tests.length > 0) {
      if (!selectedTestId || !activeOrder.tests.some(t => t.id === selectedTestId)) {
        setSelectedTestId(activeOrder.tests[0].id);
      }
    }
  }, [activeOrder, selectedTestId]);

  const filteredTemplates = useMemo(() => {
    const q = templateSearchQuery.trim().toLowerCase();
    return CLINICAL_TEMPLATES.filter(tpl => {
      const matchesCategory = templateCategoryFilter === 'ALL' || tpl.category.toLowerCase() === templateCategoryFilter.toLowerCase();
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.category.toLowerCase().includes(q) ||
        tpl.department.toLowerCase().includes(q) ||
        tpl.id.toLowerCase().includes(q)
      );
    });
  }, [templateSearchQuery, templateCategoryFilter]);

  const loadOrderAndTestReport = useCallback((orderId: string, testId: string, forceReset = false) => {
    if (!orderId || !testId) return;
    const reportKey = `${orderId}___${testId}`;
    if (!forceReset && loadedReportKeyRef.current === reportKey) {
      return; // Already loaded, do not overwrite in-progress typing!
    }
    loadedReportKeyRef.current = reportKey;

    const existingRep = reports.find(r => r.orderId === orderId && r.testId === testId);
    if (existingRep && !forceReset) {
      setEditorContent(existingRep.findingsHtml);
      editorContentRef.current = existingRep.findingsHtml;
      if (existingRep.fontSize) {
        setEditorFontSize(existingRep.fontSize);
      }
      if (existingRep.lineHeight) {
        setEditorLineHeight(existingRep.lineHeight);
      }
      setImpression(existingRep.impression);
      setRecommendations(existingRep.recommendations || '');
      setSelectedDoctorName(existingRep.doctorName);
      setSelectedDoctorSpecialty(existingRep.doctorSpecialty);
      setSelectedDoctorRegNo(existingRep.doctorRegistrationNo);
      return;
    }

    // Check if user has an unsaved draft in localStorage
    const savedDraftRaw = localStorage.getItem(`atlas_draft_${orderId}_${testId}`);
    if (savedDraftRaw && !forceReset) {
      try {
        const draft = JSON.parse(savedDraftRaw);
        if (draft.findingsHtml) {
          setEditorContent(draft.findingsHtml);
          editorContentRef.current = draft.findingsHtml;
          if (draft.fontSize) {
            setEditorFontSize(draft.fontSize);
          }
          if (draft.lineHeight) {
            setEditorLineHeight(draft.lineHeight);
          }
          setImpression(draft.impression || '');
          setRecommendations(draft.recommendations || '');
          return;
        }
      } catch (e) {}
    }

    // Otherwise, initialize from matched template blueprint
    const ord = orders.find(o => o.id === orderId);
    const activeTest = ord?.tests.find(t => t.id === testId) || ord?.tests[0];
    const catalogTest = tests.find(t => t.id === testId || (t.name && activeTest?.name && t.name.toLowerCase() === activeTest.name.toLowerCase()));

    const matchedTpl = findTemplateForTest({
      testName: activeTest?.name || catalogTest?.name || '',
      category: activeTest?.category || catalogTest?.category || (isLabTech ? 'Pathology' : 'Radiology'),
      department: activeTest?.department || catalogTest?.department || '',
      gender: ord?.patient?.gender || '',
      patientName: ord?.patient?.name || '',
      defaultTemplateId: catalogTest?.defaultTemplate
    });

    setEditorContent(matchedTpl.htmlContent);
    editorContentRef.current = matchedTpl.htmlContent;
    setImpression(matchedTpl.defaultImpression);
    setRecommendations(matchedTpl.defaultRecommendations);

    const panelRows = getStructuredPanelForTest(
      activeTest?.name || catalogTest?.name || '',
      ord?.patient?.age ?? 30,
      ord?.patient?.gender || 'Male'
    );
    setStructuredPanelRows(panelRows);
    setShowStructuredGrid(panelRows.length > 0);
  }, [orders, reports, tests, isLabTech]);

  useEffect(() => {
    if (selectedOrderId && selectedTestId) {
      loadOrderAndTestReport(selectedOrderId, selectedTestId);
    }
  }, [selectedOrderId, selectedTestId, loadOrderAndTestReport]);

  const handleEditorChange = useCallback((html: string) => {
    editorContentRef.current = html;
    setEditorContent(html);
    if (selectedOrderId && selectedTestId && loadedReportKeyRef.current === `${selectedOrderId}___${selectedTestId}`) {
      localStorage.setItem(`atlas_draft_${selectedOrderId}_${selectedTestId}`, JSON.stringify({
        findingsHtml: html,
        impression,
        recommendations,
        fontSize: editorFontSize,
        lineHeight: editorLineHeight,
        timestamp: Date.now()
      }));
    }
  }, [selectedOrderId, selectedTestId, impression, recommendations, editorFontSize, editorLineHeight]);

  // Persist font size / line height / impression / recommendations only when draft matches active loaded report key
  useEffect(() => {
    if (
      !selectedOrderId ||
      !selectedTestId ||
      !editorContentRef.current ||
      loadedReportKeyRef.current !== `${selectedOrderId}___${selectedTestId}`
    ) {
      return;
    }
    localStorage.setItem(`atlas_draft_${selectedOrderId}_${selectedTestId}`, JSON.stringify({
      findingsHtml: editorContentRef.current,
      impression,
      recommendations,
      fontSize: editorFontSize,
      lineHeight: editorLineHeight,
      timestamp: Date.now()
    }));
  }, [editorFontSize, editorLineHeight, impression, recommendations, selectedOrderId, selectedTestId]);

  const handleApplyTemplate = (templateId: string) => {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === templateId);
    if (tpl) {
      setEditorContent(tpl.htmlContent);
      editorContentRef.current = tpl.htmlContent;
      setImpression(tpl.defaultImpression);
      setRecommendations(tpl.defaultRecommendations);
      if (selectedOrderId && selectedTestId) {
        localStorage.setItem(`atlas_draft_${selectedOrderId}_${selectedTestId}`, JSON.stringify({
          findingsHtml: tpl.htmlContent,
          impression: tpl.defaultImpression,
          recommendations: tpl.defaultRecommendations,
          fontSize: editorFontSize,
          lineHeight: editorLineHeight,
          timestamp: Date.now()
        }));
      }
      showToast(`Loaded "${tpl.name}" template`);
    }
  };

  const handleUpdateStructuredRow = (key: string, nextValue: string) => {
    setStructuredPanelRows(prev =>
      prev.map(row => {
        if (row.key !== key) return row;
        return {
          ...row,
          value: nextValue,
          flag: evaluateParameterFlag(nextValue, row.min, row.max, row.criticalLow, row.criticalHigh)
        };
      })
    );
  };

  const handleSyncStructuredTableToReport = () => {
    if (!activeTest || structuredPanelRows.length === 0) return;
    const htmlTable = buildStructuredHtmlTable(structuredPanelRows, activeTest.name);
    setEditorContent(htmlTable);
    editorContentRef.current = htmlTable;
    const criticals = structuredPanelRows.filter(r => r.flag === 'CRITICAL_LOW' || r.flag === 'CRITICAL_HIGH');
    const abnormals = structuredPanelRows.filter(r => r.flag === 'LOW' || r.flag === 'HIGH');
    if (criticals.length > 0) {
      setImpression(
        `CRITICAL ALERT: ${criticals.map(c => `${c.name}: ${c.value} ${c.unit} (${c.flag})`).join('; ')}. Immediate clinician notification recommended.`
      );
    } else if (abnormals.length > 0) {
      setImpression(
        `Abnormal findings: ${abnormals.map(a => `${a.name}: ${a.value} ${a.unit} (${a.flag})`).join(', ')}. Correlate clinically.`
      );
    } else if (structuredPanelRows.some(r => r.value.trim() !== '')) {
      setImpression('All measured hematology / biochemistry parameters are within biological reference intervals.');
    }
    showToast('Synced structured parameter grid into formatted report');
  };

  const handleSimulateAnalyzerData = () => {
    if (!activeTest || activeTest.category !== 'Pathology') {
      showToast('Analyzer demo data applies only to Pathology / Hematology / Biochemistry panels.');
      return;
    }
    setIsSimulatingAnalyzer(true);
    setTimeout(() => {
      setIsSimulatingAnalyzer(false);
      const demoValues: Record<string, string> = {
        hb: (13.2 + Math.random() * 2.2).toFixed(1),
        tlc: String(Math.floor(5800 + Math.random() * 3200)),
        platelets: String(Math.floor(210000 + Math.random() * 90000)),
        rbc: (4.4 + Math.random() * 0.8).toFixed(2),
        pcv: (39 + Math.random() * 6).toFixed(1),
        mcv: (84 + Math.random() * 8).toFixed(1),
        fbs: String(Math.floor(82 + Math.random() * 25)),
        hba1c: (5.2 + Math.random() * 0.8).toFixed(1),
        tsh: (1.8 + Math.random() * 1.5).toFixed(2)
      };
      if (structuredPanelRows.length > 0) {
        const nextRows = structuredPanelRows.map(r => {
          const v = demoValues[r.key] ?? r.value;
          return {
            ...r,
            value: v,
            flag: v ? evaluateParameterFlag(v, r.min, r.max, r.criticalLow, r.criticalHigh) : r.flag
          };
        });
        setStructuredPanelRows(nextRows);
        const tableHtml = buildStructuredHtmlTable(nextRows, `${activeTest.name} (Analyzer Demo)`);
        setEditorContent(tableHtml);
        editorContentRef.current = tableHtml;
      }
      showToast('Demo analyzer parameters populated into parameter grid');
    }, 450);
  };

  const findExactStaffSignatory = (docName: string) => {
    const cleanTarget = String(docName || '').trim().toLowerCase();
    return staff.find(s => (s.name || '').trim().toLowerCase() === cleanTarget);
  };

  const handleSaveDraft = () => {
    if (!selectedOrderId || !selectedTestId) return;
    if (isAuthorized) {
      showToast('Authorized reports are locked. Use "Issue Addendum / Amendment" instead.');
      return;
    }
    const docStaff = findExactStaffSignatory(selectedDoctorName);
    const content = editorContentRef.current || editorContent;
    saveReportDraft({
      orderId: selectedOrderId,
      testId: selectedTestId,
      findingsHtml: content,
      impression,
      recommendations,
      doctorName: selectedDoctorName,
      doctorSpecialty: selectedDoctorSpecialty,
      doctorRegistrationNo: docStaff?.registrationNo || selectedDoctorRegNo,
      doctorSignatureUrl: docStaff?.signatureUrl,
      doctorSealUrl: docStaff?.sealUrl,
      status: 'DRAFT',
      structuredResults: structuredPanelRows.filter(r => r.value.trim() !== '').map(r => ({
        key: r.key,
        name: r.name,
        value: r.value,
        unit: r.unit,
        rangeLabel: r.rangeLabel,
        flag: r.flag
      })),
      fontSize: editorFontSize,
      lineHeight: editorLineHeight
    });
    localStorage.removeItem(`atlas_draft_${selectedOrderId}_${selectedTestId}`);
    showToast('Report draft saved successfully');
  };

  const handleSubmitForDoctorReview = () => {
    if (!selectedOrderId || !selectedTestId) return;
    const content = editorContentRef.current || editorContent;
    if (stripHtmlToText(content).length < 8) {
      showToast('Enter clinical findings before submitting for doctor verification.');
      return;
    }
    handleSaveDraft();
    showToast('Draft submitted for Consultant Doctor sign-off.');
  };

  const handleAuthorizeAndSign = () => {
    if (!selectedOrderId || !selectedTestId) return;
    if (!canAuthorize) {
      showToast('Authorization requires Consultant Doctor or Super Admin privilege.');
      return;
    }
    const content = editorContentRef.current || editorContent;
    const plain = stripHtmlToText(content);
    if (plain.length < 10) {
      showToast('Cannot authorize empty findings. Enter observations before signing.');
      return;
    }
    if (!impression.trim()) {
      showToast('Please enter a Clinical Impression / Conclusion before authorizing.');
      return;
    }
    if (plain.includes('_____')) {
      showToast('Replace blank placeholder blanks (_____) with measured values before authorizing.');
      return;
    }

    const docStaff = findExactStaffSignatory(selectedDoctorName);
    const rep = saveReportDraft({
      orderId: selectedOrderId,
      testId: selectedTestId,
      findingsHtml: content,
      impression,
      recommendations,
      doctorName: selectedDoctorName,
      doctorSpecialty: selectedDoctorSpecialty,
      doctorRegistrationNo: docStaff?.registrationNo || selectedDoctorRegNo,
      doctorSignatureUrl: docStaff?.signatureUrl,
      doctorSealUrl: docStaff?.sealUrl,
      status: 'AUTHORIZED',
      structuredResults: structuredPanelRows.filter(r => r.value.trim() !== '').map(r => ({
        key: r.key,
        name: r.name,
        value: r.value,
        unit: r.unit,
        rangeLabel: r.rangeLabel,
        flag: r.flag
      })),
      fontSize: editorFontSize,
      lineHeight: editorLineHeight
    });

    const authRes = authorizeReport(rep.id, {
      name: selectedDoctorName,
      specialty: selectedDoctorSpecialty,
      regNo: docStaff?.registrationNo || selectedDoctorRegNo,
      signatureUrl: docStaff?.signatureUrl,
      sealUrl: docStaff?.sealUrl
    });
    if (!authRes.success) {
      showToast(authRes.error || 'Unable to authorize report.');
      return;
    }

    localStorage.removeItem(`atlas_draft_${selectedOrderId}_${selectedTestId}`);

    setPreviewReport({
      ...rep,
      fontSize: editorFontSize,
      lineHeight: editorLineHeight,
      doctorSignatureUrl: docStaff?.signatureUrl,
      doctorSealUrl: docStaff?.sealUrl,
      status: 'AUTHORIZED',
      authorizedAt: new Date().toISOString()
    });

    showToast('Report authorized and digitally signed! Ready for WhatsApp delivery.');
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const filteredOrders = orders.filter(ord => {
    if (ord.isDeleted || ord.deletionPendingApproval) return false;
    const dateMatches =
      isDateInSelectedRange(ord.createdAt, docDateRange, docStartDate, docEndDate) ||
      (ord.appointmentDate ? isDateInSelectedRange(ord.appointmentDate, docDateRange, docStartDate, docEndDate) : false);
    if (!dateMatches) return false;
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      ord.patient.name.toLowerCase().includes(q) ||
      ord.patientId.toLowerCase().includes(q) ||
      (ord.invoiceNumber && ord.invoiceNumber.toLowerCase().includes(q)) ||
      (ord.barcode && ord.barcode.toLowerCase().includes(q)) ||
      ord.id.toLowerCase().includes(q);

    if (!matchesSearch) return false;
    if (filterModality === 'OVERDUE') {
      return calculateTatStatus(ord.createdAt, ord.tests || [], ord.status).state === 'BREACHED';
    }
    if (filterModality === 'ALL') return true;
    return ord.tests.some(t => t.category === filterModality);
  });

  const activeTest = activeOrder?.tests.find(t => t.id === selectedTestId) || activeOrder?.tests[0];
  const currentSavedReport = reports.find(r => r.orderId === selectedOrderId && r.testId === selectedTestId);
  const isAuthorized = currentSavedReport?.status === 'AUTHORIZED';

  const openCurrentReportPreview = () => {
    if (!activeOrder) return;
    const rep = reports.find(r => r.orderId === selectedOrderId && r.testId === selectedTestId);
    const docStaff = findExactStaffSignatory(selectedDoctorName);
    const liveHtml = editorContentRef.current || editorContent;
    setPreviewReport({
      ...(rep || {
        id: `PREVIEW-${Date.now().toString().slice(-4)}`,
        orderId: selectedOrderId,
        testId: selectedTestId,
        testName: activeTest?.name || 'Diagnostic Investigation',
        patientId: activeOrder.patientId,
        patientName: activeOrder.patient.name,
        patientAge: activeOrder.patient.age,
        patientGender: activeOrder.patient.gender,
        category: activeTest?.category || 'Radiology',
        status: 'DRAFT',
        attachments: [],
      }),
      findingsHtml: liveHtml,
      impression,
      recommendations,
      doctorName: selectedDoctorName,
      doctorSpecialty: selectedDoctorSpecialty,
      doctorRegistrationNo: docStaff?.registrationNo || selectedDoctorRegNo,
      doctorSignatureUrl: docStaff?.signatureUrl,
      doctorSealUrl: docStaff?.sealUrl,
      fontSize: editorFontSize,
      lineHeight: editorLineHeight
    });
  };

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 bg-sky-900 border border-sky-600 text-white rounded-2xl shadow-2xl animate-fade-in text-xs font-semibold">
          <Sparkles className="w-4 h-4 text-cyan-300" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Bar */}
      <div className={`flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 bg-white border rounded-3xl shadow-xs ${
        isLabTech ? 'border-emerald-200' : 'border-sky-100'
      }`}>
        <div className="flex items-center gap-3.5">
          <div className={`p-3 rounded-2xl border ${
            isLabTech ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-cyan-50 text-cyan-700 border-cyan-100'
          }`}>
            {isLabTech ? <FlaskConical className="w-6 h-6 text-emerald-600" /> : <Stethoscope className="w-6 h-6" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900 tracking-tight">
                {isLabTech ? 'Lab Technician Workstation' : 'Consultant Diagnostic Workstation'}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                LIMS &amp; Clinical Diagnostic Suite
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Center: <strong>{selectedCenter.name}</strong> • Signed In: <strong>{currentStaff?.name || currentUser?.name || 'Clinician'}</strong>
              {!canAuthorize && <span className="ml-2 text-amber-700 font-bold">(Draft Mode — Doctor Sign-off Required)</span>}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsPdfCropModalOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2 bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-500 hover:to-cyan-500 text-white rounded-2xl text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            <Scissors className="w-4 h-4 text-cyan-200" />
            <span>Crop &amp; Ingest External Lab PDF</span>
          </button>

          <button
            type="button"
            onClick={handleSimulateAnalyzerData}
            disabled={isSimulatingAnalyzer || activeTest?.category !== 'Pathology' || isAuthorized}
            title={activeTest?.category !== 'Pathology' ? 'Enabled only for Pathology / Blood Biochemistry investigations' : 'Populate demo analyzer sample into parameter grid'}
            className="flex items-center gap-2 px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 border border-emerald-300 text-emerald-800 rounded-2xl text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            <Cpu className="w-4 h-4 text-emerald-600" />
            {isSimulatingAnalyzer ? 'Ingesting...' : 'Demo Analyzer Sample'}
          </button>

          <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 text-xs">
            <UserCheck className="w-4 h-4 text-sky-600" />
            <select
              value={selectedDoctorName}
              onChange={e => {
                const docName = e.target.value;
                setSelectedDoctorName(docName);
                const found = AVAILABLE_DOCTORS.find(d => d.name === docName);
                if (found) {
                  setSelectedDoctorSpecialty(found.qualification);
                  setSelectedDoctorRegNo(found.regNo);
                }
              }}
              className="bg-transparent text-slate-800 font-bold focus:outline-none cursor-pointer"
            >
              {AVAILABLE_DOCTORS.map(doc => (
                <option key={doc.id} value={doc.name}>
                  {doc.name} ({doc.qualification} - Reg: {doc.regNo})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Live Diagnostic Queue */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-sky-100 rounded-3xl p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Layers className="w-4 h-4 text-sky-600" />
                Center Queue ({filteredOrders.length})
              </h3>
              <div className="flex flex-wrap gap-1">
                {(['ALL', 'Radiology', 'Pathology', 'OVERDUE'] as const).map(mod => (
                  <button
                    key={mod}
                    type="button"
                    onClick={() => setFilterModality(mod)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                      filterModality === mod
                        ? mod === 'OVERDUE' ? 'bg-rose-600 text-white shadow-xs' : 'bg-sky-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mod === 'OVERDUE' ? 'TAT Overdue' : mod}
                  </button>
                ))}
              </div>
            </div>

            {/* Search & Date Filter */}
            <div className="space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Scan barcode or search name / UHID / bill..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <DateRangeFilter
                preset={docDateRange}
                startDate={docStartDate}
                endDate={docEndDate}
                onPresetChange={setDocDateRange}
                onStartDateChange={setDocStartDate}
                onEndDateChange={setDocEndDate}
                className="w-full"
                selectClassName="w-full text-[11px] py-1.5"
                inputClassName="text-[11px] py-1 px-2"
              />
            </div>

            {/* Orders List */}
            <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
              {filteredOrders.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs">
                  No cases in queue for this center.
                </div>
              ) : (
                filteredOrders.map(ord => {
                  const isSelected = ord.id === selectedOrderId;
                  const ordReports = getReportsByOrderId(ord.id);
                  const authCount = ordReports.filter(r => r.status === 'AUTHORIZED').length;
                  const totalTestsCount = Math.max(1, ord.tests?.length || 1);
                  const isAllAuthorized = authCount >= totalTestsCount && authCount > 0;
                  const tatInfo = calculateTatStatus(ord.createdAt, ord.tests || [], ord.status);

                  return (
                    <div
                      key={ord.id}
                      onClick={() => {
                        setSelectedOrderId(ord.id);
                        if (ord.tests[0]) setSelectedTestId(ord.tests[0].id);
                      }}
                      className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-sky-50 border-sky-500 shadow-sm'
                          : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-900 text-xs">{ord.patient.name}</span>
                            <span className="text-[10px] text-slate-500 font-medium">
                              ({ord.patient.gender[0]}/{formatPatientAgeDisplay(ord.patient.age, ord.patient.ageMonths, ord.patient.ageDays)})
                            </span>
                          </div>
                          <p className="text-[10px] font-mono text-sky-700 mt-0.5">
                            {ord.patientId} • #{ord.barcode}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold ${
                              ord.status === 'SAMPLE_REJECTED' || ord.status === 'RECOLLECTION_REQUIRED'
                                ? 'bg-rose-100 text-rose-800'
                                : isAllAuthorized
                                ? 'bg-emerald-100 text-emerald-800'
                                : ord.status === 'DOCTOR_REVIEW'
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {isAllAuthorized
                              ? 'AUTHORIZED'
                              : totalTestsCount > 1 && authCount > 0
                              ? `${authCount}/${totalTestsCount} SIGNED`
                              : ord.status.replace('_', ' ')}
                          </span>
                          {!isAllAuthorized && (
                            <span
                              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                tatInfo.state === 'BREACHED'
                                  ? 'bg-rose-100 text-rose-800'
                                  : tatInfo.state === 'DUE_SOON'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              <Clock className="w-2.5 h-2.5" />
                              {tatInfo.label}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-1.5">
                        <div className="flex flex-wrap gap-1">
                          {ord.tests.map(t => (
                            <span
                              key={t.id}
                              className="px-2 py-0.5 bg-white text-slate-700 rounded text-[10px] font-medium border border-slate-200 truncate"
                            >
                              {t.name}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Rich Diagnostic Workstation */}
        <div className="lg:col-span-8 space-y-4">
          {activeOrder ? (
            <div className="bg-white border border-sky-100 rounded-3xl p-6 shadow-xs space-y-5">
              {/* Active Patient & Test Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900">
                      {activeOrder.patient.name}
                    </h3>
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-mono font-bold">
                      {activeOrder.patientId}
                    </span>
                    {isAuthorized && (
                      <span className="flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Authorized
                      </span>
                    )}
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200 font-bold">
                      {activeOrder.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Ref: <strong>{activeOrder.referringDoctorName}</strong> • Barcode: <strong className="font-mono text-sky-700">{activeOrder.barcode}</strong>
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    {(!activeOrder.sampleCollected || activeOrder.status === 'ORDER_PLACED' || activeOrder.status === 'SAMPLE_REJECTED') && (
                      <button
                        type="button"
                        onClick={() => {
                          markSampleCollected(activeOrder.id, currentUser?.name || currentStaff?.name);
                          showToast(`Marked specimen collected for ${activeOrder.invoiceNumber}`);
                        }}
                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Droplets className="w-3 h-3" />
                        Collect Sample
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowBarcodeModal(true)}
                      className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <QrCode className="w-3 h-3 text-sky-600" />
                      Tube Barcodes
                    </button>
                    {activeOrder.status !== 'SAMPLE_REJECTED' && !isAuthorized && (
                      <button
                        type="button"
                        onClick={() => setShowRejectSampleModal(true)}
                        className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <AlertTriangle className="w-3 h-3" />
                        Reject Specimen
                      </button>
                    )}
                  </div>
                </div>

                {/* Switch between multiple tests */}
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-500 font-bold">Test:</span>
                  <div className="flex gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                    {activeOrder.tests.map(t => (
                      <button
                        key={t.id}
                        onClick={() => setSelectedTestId(t.id)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          selectedTestId === t.id
                            ? 'bg-sky-600 text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {t.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Multiple Investigations in this Order Selector */}
              {activeOrder.tests.length > 1 && (
                <div className="p-4 bg-gradient-to-r from-sky-50 via-indigo-50 to-emerald-50 border border-sky-200 rounded-2xl space-y-3 shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <div>
                      <h4 className="text-xs font-black text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                        <Layers className="w-4 h-4 text-sky-600" />
                        Order Contains {activeOrder.tests.length} Separate Investigations
                      </h4>
                      <p className="text-[11px] text-slate-600">
                        Click any test below to draft, customize templates, and save its individual report:
                      </p>
                    </div>
                    <span className="text-[10px] font-extrabold text-sky-800 bg-white px-2.5 py-1 rounded-full border border-sky-200 self-start sm:self-auto shadow-xs">
                      Editing Report {activeOrder.tests.findIndex(t => t.id === selectedTestId) + 1} of {activeOrder.tests.length}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {activeOrder.tests.map((testItem, idx) => {
                      const isCurrent = selectedTestId === testItem.id;
                      const rep = reports.find(r => r.orderId === activeOrder.id && r.testId === testItem.id);
                      const isAuth = rep?.status === 'AUTHORIZED';
                      const isDraft = rep && !isAuth;

                      return (
                        <button
                          key={testItem.id}
                          type="button"
                          onClick={() => setSelectedTestId(testItem.id)}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            isCurrent
                              ? 'bg-white border-sky-600 ring-2 ring-sky-500/20 shadow-sm'
                              : 'bg-white/80 border-slate-200 hover:bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <span className="text-[10px] font-bold text-slate-500">
                              Report #{idx + 1}
                            </span>
                            <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full ${
                              isAuth
                                ? 'bg-emerald-100 text-emerald-800'
                                : isDraft
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}>
                              {isAuth ? '✓ Authorized' : isDraft ? 'Draft' : 'Pending'}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-slate-900 truncate" title={testItem.name}>
                            {testItem.name}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate mt-0.5">
                            {testItem.department} • {testItem.category}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Specimen Rejected Banner */}
              {(activeOrder.status === 'SAMPLE_REJECTED' || activeOrder.status === 'RECOLLECTION_REQUIRED') && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-2.5 text-xs text-rose-900">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Specimen Rejected / Re-collection Required:</strong>{' '}
                    {activeOrder.sampleRejectedReason || 'Specimen quality unacceptable (hemolyzed/clotted/insufficient volume).'}
                    {activeOrder.sampleRejectedBy && <span className="text-rose-700 ml-1">({activeOrder.sampleRejectedBy})</span>}
                  </div>
                </div>
              )}

              {/* Searchable Diagnostic Template Selector */}
              <div className="p-3 bg-sky-50/70 rounded-2xl border border-sky-100 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileEdit className="w-4 h-4 text-sky-600" />
                    <span className="text-xs font-bold text-slate-800">Diagnostic Template:</span>
                    <button
                      type="button"
                      onClick={() => setIsTemplatePickerOpen(prev => !prev)}
                      className="px-3 py-1 bg-white hover:bg-sky-50 text-slate-900 border border-slate-300 rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs cursor-pointer transition-all"
                    >
                      <Search className="w-3.5 h-3.5 text-sky-600" />
                      <span>Search & Select Template ({filteredTemplates.length})</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isAuthorized}
                      onClick={() => setShowResetTemplateConfirm(true)}
                      className="text-[11px] px-2.5 py-1 text-slate-600 hover:text-slate-900 disabled:opacity-40 hover:bg-white rounded-lg border border-slate-200 transition-colors flex items-center gap-1 cursor-pointer"
                      title="Reset to clean template blueprint"
                    >
                      <RotateCcw className="w-3 h-3 text-slate-500" />
                      <span>Reset to Template</span>
                    </button>

                    <div className="text-[11px] text-slate-500 flex items-center gap-1.5 ml-1">
                      <span>Modality: <strong className="text-sky-700">{activeTest?.category}</strong></span>
                      <span>•</span>
                      <span>Dept: <strong className="text-slate-700">{activeTest?.department}</strong></span>
                    </div>
                  </div>
                </div>

                {/* Searchable Template Picker Dropdown */}
                {isTemplatePickerOpen && (
                  <div className="p-3 bg-white border border-sky-200 rounded-2xl shadow-xl space-y-2.5 mt-2 transition-all">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                      <div className="relative flex-1 min-w-[200px]">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          value={templateSearchQuery}
                          onChange={e => setTemplateSearchQuery(e.target.value)}
                          placeholder="Search diagnostic (e.g. cbc, usg, urine, echo, lipid, female, male...)"
                          className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                          autoFocus
                        />
                      </div>
                      <div className="flex items-center gap-1">
                        {(['ALL', 'Pathology', 'Radiology', 'Cardiology'] as const).map(cat => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setTemplateCategoryFilter(cat)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                              templateCategoryFilter === cat ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setIsTemplatePickerOpen(false)}
                          className="p-1 hover:bg-slate-100 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer ml-1"
                          title="Close search"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="max-h-56 overflow-y-auto space-y-1 divide-y divide-slate-100 pr-1">
                      {filteredTemplates.length === 0 ? (
                        <p className="text-xs text-slate-500 py-3 text-center">No diagnostics match "{templateSearchQuery}"</p>
                      ) : (
                        filteredTemplates.map(tpl => (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => {
                              handleApplyTemplate(tpl.id);
                              setIsTemplatePickerOpen(false);
                            }}
                            className="w-full text-left p-2 hover:bg-sky-50 rounded-xl flex items-center justify-between gap-3 text-xs transition-colors cursor-pointer"
                          >
                            <div>
                              <span className="font-bold text-slate-900 block">{tpl.name}</span>
                              <span className="text-[10px] text-slate-500">{tpl.department}</span>
                            </div>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              tpl.category === 'Pathology' ? 'bg-purple-100 text-purple-800' :
                              tpl.category === 'Cardiology' ? 'bg-rose-100 text-rose-800' : 'bg-sky-100 text-sky-800'
                            }`}>
                              {tpl.category}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Structured Pathology Parameter Panel (Auto H/L/Critical Flags + Reference Ranges) */}
              {structuredPanelRows.length > 0 && (
                <div className="border border-emerald-200 rounded-2xl bg-emerald-50/40 overflow-hidden">
                  <div className="px-4 py-2.5 bg-emerald-50 border-b border-emerald-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FlaskConical className="w-4 h-4 text-emerald-700" />
                      <span className="text-xs font-extrabold text-emerald-950">
                        Structured Analyte Entry ({activeTest?.name})
                      </span>
                      {structuredPanelRows.some(r => r.flag === 'CRITICAL_HIGH' || r.flag === 'CRITICAL_LOW') && (
                        <span className="px-2 py-0.5 bg-rose-600 text-white rounded-full text-[10px] font-black animate-pulse">
                          CRITICAL ALERT
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {!isAuthorized && (
                        <button
                          type="button"
                          onClick={handleSyncStructuredTableToReport}
                          className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                        >
                          Sync Table into Report
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowStructuredGrid(prev => !prev)}
                        className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-[11px] font-bold text-slate-700 cursor-pointer"
                      >
                        {showStructuredGrid ? 'Hide Grid' : 'Show Grid'}
                      </button>
                    </div>
                  </div>

                  {showStructuredGrid && (
                    <div className="p-3 overflow-x-auto">
                      <table className="w-full text-xs text-left border-collapse bg-white rounded-xl overflow-hidden border border-slate-200">
                        <thead className="bg-slate-100 text-slate-700 text-[10px] uppercase">
                          <tr>
                            <th className="p-2 border-b border-slate-200">Parameter</th>
                            <th className="p-2 border-b border-slate-200 w-32">Result Value</th>
                            <th className="p-2 border-b border-slate-200">Unit</th>
                            <th className="p-2 border-b border-slate-200">Biological Ref ({activeOrder.patient.gender})</th>
                            <th className="p-2 border-b border-slate-200 text-center">Flag</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {structuredPanelRows.map(row => (
                            <tr key={row.key}>
                              <td className="p-2 font-semibold text-slate-900">{row.name}</td>
                              <td className="p-1.5">
                                <input
                                  type="text"
                                  disabled={isAuthorized}
                                  value={row.value}
                                  onChange={e => handleUpdateStructuredRow(row.key, e.target.value)}
                                  placeholder="Enter..."
                                  className="w-full px-2 py-1 border border-slate-300 rounded-lg text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 disabled:bg-slate-100"
                                />
                              </td>
                              <td className="p-2 text-slate-600">{row.unit}</td>
                              <td className="p-2 text-slate-600 font-mono text-[11px]">{row.rangeLabel}</td>
                              <td className="p-2 text-center">
                                <span
                                  className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                    row.flag === 'CRITICAL_HIGH' || row.flag === 'CRITICAL_LOW'
                                      ? 'bg-rose-600 text-white'
                                      : row.flag === 'HIGH'
                                      ? 'bg-rose-100 text-rose-800'
                                      : row.flag === 'LOW'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-emerald-100 text-emerald-800'
                                  }`}
                                >
                                  {row.value.trim() ? row.flag.replace('_', ' ') : '—'}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Microsoft Word / Google Docs Style WYSIWYG Report Editor */}
              <div className="border border-slate-300 rounded-2xl overflow-hidden shadow-xs flex flex-col min-h-[680px] max-h-[900px]">
                <WordStyleReportEditor
                  html={editorContent}
                  onChange={handleEditorChange}
                  documentFontSize={editorFontSize}
                  onDocumentFontSizeChange={setEditorFontSize}
                  documentLineHeight={editorLineHeight}
                  onDocumentLineHeightChange={setEditorLineHeight}
                  documentTitle={activeTest?.name ? `${activeTest.name} — ${activeOrder.patient.name}` : undefined}
                  readOnly={isAuthorized}
                  onSaveDraft={handleSaveDraft}
                  onOpenPrintPreview={openCurrentReportPreview}
                  patientPreview={(() => {
                    const dt = activeOrder?.createdAt ? new Date(activeOrder.createdAt) : new Date();
                    const dd = String(dt.getDate()).padStart(2, '0');
                    const mm = String(dt.getMonth() + 1).padStart(2, '0');
                    const yyyy = dt.getFullYear();
                    const gInit = (activeOrder.patient.gender || '').trim().toUpperCase().startsWith('F')
                      ? 'F'
                      : (activeOrder.patient.gender || '').trim().toUpperCase().startsWith('M')
                        ? 'M'
                        : activeOrder.patient.gender || '';
                    return {
                      patientName: activeOrder.patient.name,
                      ageSex: `${formatPatientAgeDisplay(activeOrder.patient.age, activeOrder.patient.ageMonths, activeOrder.patient.ageDays)}/${gInit}`,
                      referredBy: activeOrder.referringDoctorName || 'Self',
                      dateStr: `${dd}/${mm}/${yyyy}`,
                      doctorName: selectedDoctorName,
                      doctorQualification: selectedDoctorSpecialty,
                      doctorRegNo: selectedDoctorRegNo ? `Reg. No. ${selectedDoctorRegNo}` : undefined,
                    };
                  })()}
                />
              </div>

              {/* Impression & Advice */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-sky-600" />
                    Clinical Impression / Diagnosis:
                  </label>
                  <textarea
                    rows={3}
                    value={impression}
                    onChange={e => setImpression(e.target.value)}
                    placeholder="E.g., Normal study / No acute pathology..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                    Recommendations / Clinical Notes:
                  </label>
                  <textarea
                    rows={3}
                    value={recommendations}
                    onChange={e => setRecommendations(e.target.value)}
                    placeholder="E.g., Correlate clinically..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                  />
                </div>
              </div>

              {/* Doctor Sign-off & Consultant Configuration (Editable) */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800 uppercase flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-sky-600" />
                    Consultant Doctor / Authorizing Sign-off (Editable):
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] text-slate-400 font-bold uppercase">Presets:</span>
                    {AVAILABLE_DOCTORS.map(doc => (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => {
                          setSelectedDoctorName(doc.name);
                          setSelectedDoctorSpecialty(doc.qualification);
                          setSelectedDoctorRegNo(doc.regNo);
                          showToast(`Applied ${doc.name} preset`);
                        }}
                        className={`px-2.5 py-1 text-[10px] rounded-lg font-bold border cursor-pointer shadow-2xs transition-all ${
                          selectedDoctorName === doc.name
                            ? 'bg-sky-600 text-white border-sky-600'
                            : 'bg-white hover:bg-sky-50 text-slate-700 border-slate-300 hover:border-sky-400'
                        }`}
                      >
                        {doc.name} ({doc.regNo})
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 uppercase block mb-1">
                      Doctor Name (Editable):
                    </label>
                    <input
                      type="text"
                      value={selectedDoctorName}
                      onChange={e => setSelectedDoctorName(e.target.value)}
                      placeholder="Doctor Name (e.g. Dr. Bhavna Singhal)"
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-xs text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-sky-500 shadow-2xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 uppercase block mb-1">
                      Specialty / Department:
                    </label>
                    <input
                      type="text"
                      value={selectedDoctorSpecialty}
                      onChange={e => setSelectedDoctorSpecialty(e.target.value)}
                      placeholder="Specialty (e.g. Consultant Pathologist)"
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 shadow-2xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 uppercase block mb-1">
                      Medical Registration No.:
                    </label>
                    <input
                      type="text"
                      value={selectedDoctorRegNo}
                      onChange={e => setSelectedDoctorRegNo(e.target.value)}
                      placeholder="Reg No. (e.g. MPMC / 58492 / 2018)"
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-xs text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-sky-500 shadow-2xs"
                    />
                  </div>
                </div>
              </div>

              {/* Action Toolbar */}
              <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="text-xs text-slate-500 flex items-center gap-2">
                  <span>Current Test: <strong className="text-slate-800">{activeTest?.name}</strong></span>
                  {activeOrder.tests.length > 1 && (
                    <span className="text-[10px] bg-slate-100 px-2 py-0.5 rounded-full font-bold text-slate-600">
                      {activeOrder.tests.findIndex(t => t.id === selectedTestId) + 1} of {activeOrder.tests.length}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
                  {!isAuthorized && (
                    <button
                      type="button"
                      onClick={handleSaveDraft}
                      className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-xs transition-colors cursor-pointer"
                    >
                      <Save className="w-4 h-4 text-slate-500" />
                      Save Draft
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={openCurrentReportPreview}
                    className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 bg-sky-50 hover:bg-sky-100 text-sky-800 font-bold rounded-xl text-xs transition-colors cursor-pointer"
                  >
                    <Eye className="w-4 h-4 text-sky-600" />
                    Preview PDF
                  </button>

                  {!canAuthorize ? (
                    <button
                      type="button"
                      disabled={isAuthorized}
                      onClick={handleSubmitForDoctorReview}
                      className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black rounded-xl text-xs shadow-md transition-all cursor-pointer"
                    >
                      <UserCheck className="w-4 h-4" />
                      {isAuthorized ? 'Authorized by Doctor' : 'Submit for Doctor Sign-off'}
                    </button>
                  ) : isAuthorized ? (
                    <button
                      type="button"
                      onClick={() => {
                        setAmendmentReason('');
                        setAmendmentImpression(impression);
                        setAmendmentHtml(editorContentRef.current || editorContent);
                        setShowAmendModal(true);
                      }}
                      className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-black rounded-xl text-xs shadow-md transition-all cursor-pointer"
                    >
                      <Lock className="w-4 h-4" />
                      Issue Addendum / Amendment
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleAuthorizeAndSign}
                      className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-500 hover:to-cyan-500 text-white font-black rounded-xl text-xs shadow-md shadow-sky-600/20 transition-all active:scale-95 cursor-pointer"
                    >
                      <FileCheck className="w-4 h-4" />
                      Authorize &amp; Sign Report
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-sky-100 rounded-3xl p-12 text-center text-slate-400 shadow-xs">
              <Stethoscope className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h4 className="text-base font-bold text-slate-700">No Investigation Selected</h4>
              <p className="text-xs text-slate-500 mt-1">
                Please select a patient from the queue on the left to begin reporting.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Barcode Slip Modal (Real Code128B & Tube Labels) */}
      {showBarcodeModal && activeOrder && (
        <BarcodeSlipModal order={activeOrder} onClose={() => setShowBarcodeModal(false)} />
      )}

      {/* Specimen Rejection Modal */}
      {showRejectSampleModal && activeOrder && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowRejectSampleModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-rose-200 space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-rose-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                Reject Specimen &amp; Request Re-collection
              </h3>
              <button
                type="button"
                onClick={() => setShowRejectSampleModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['Hemolyzed Sample', 'Clotted EDTA Sample', 'Insufficient Volume', 'Unlabeled Container'].map(preset => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRejectSampleReason(preset)}
                  className="px-2.5 py-1 bg-slate-100 hover:bg-rose-50 border border-slate-200 text-slate-700 rounded-lg text-[11px] font-bold cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={rejectSampleReason}
              onChange={e => setRejectSampleReason(e.target.value)}
              placeholder="Enter mandatory specimen rejection reason..."
              className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRejectSampleModal(false)}
                className="px-4 py-2 bg-slate-100 text-slate-700 font-bold rounded-xl text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!rejectSampleReason.trim()}
                onClick={() => {
                  rejectSample(activeOrder.id, rejectSampleReason.trim(), currentUser?.name);
                  setShowRejectSampleModal(false);
                  setRejectSampleReason('');
                  showToast('Specimen marked rejected; reception notified for recollection.');
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold rounded-xl text-xs cursor-pointer"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Amendment / Addendum Modal */}
      {showAmendModal && currentSavedReport && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowAmendModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-amber-200 space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-amber-950 flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-600" />
                Issue Clinical Addendum / Amendment (Audit Logged)
              </h3>
              <button
                type="button"
                onClick={() => setShowAmendModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Mandatory Amendment Reason *
              </label>
              <input
                type="text"
                value={amendmentReason}
                onChange={e => setAmendmentReason(e.target.value)}
                placeholder="e.g. Updated repeat platelet count / clinical clarification"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Updated Clinical Impression
              </label>
              <textarea
                rows={2}
                value={amendmentImpression}
                onChange={e => setAmendmentImpression(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Addendum Findings Note (HTML / Plain Text)
              </label>
              <textarea
                rows={4}
                value={amendmentHtml}
                onChange={e => setAmendmentHtml(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAmendModal(false)}
                className="px-4 py-2 bg-slate-100 text-slate-700 font-bold rounded-xl text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={amendmentReason.trim().length < 3}
                onClick={() => {
                  const res = amendReport(currentSavedReport.id, {
                    reason: amendmentReason.trim(),
                    impression: amendmentImpression,
                    findingsHtml: amendmentHtml
                  });
                  if (res.success && res.report) {
                    setEditorContent(res.report.findingsHtml);
                    editorContentRef.current = res.report.findingsHtml;
                    setImpression(res.report.impression);
                    setShowAmendModal(false);
                    showToast('Clinical addendum recorded and signed.');
                  } else {
                    showToast(res.error || 'Could not issue amendment.');
                  }
                }}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold rounded-xl text-xs cursor-pointer"
              >
                Save Signed Addendum
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Reset Template Confirmation Dialog */}
      {showResetTemplateConfirm && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowResetTemplateConfirm(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-200 space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <h3 className="text-sm font-black text-slate-900">Reload Template Blueprint?</h3>
            <p className="text-xs text-slate-600">
              Any unsaved edits on this test draft will be replaced by the clean template blueprint.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowResetTemplateConfirm(false)}
                className="px-3.5 py-2 bg-slate-100 text-slate-700 font-bold rounded-xl text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowResetTemplateConfirm(false);
                  loadOrderAndTestReport(selectedOrderId, selectedTestId, true);
                  localStorage.removeItem(`atlas_draft_${selectedOrderId}_${selectedTestId}`);
                }}
                className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-xl text-xs cursor-pointer"
              >
                Reload Blueprint
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {previewReport && (
        <ReportPrintView
          report={previewReport}
          order={activeOrder}
          center={selectedCenter}
          onClose={() => setPreviewReport(null)}
        />
      )}

      {/* External Lab PDF / Image Crop & Transcribe Modal */}
      {isPdfCropModalOpen && (
        <PdfCropTranscribeModal
          onClose={() => setIsPdfCropModalOpen(false)}
          patientName={activeOrder?.patient.name}
          testName={activeTest?.name}
          onInsertToReport={data => {
            setEditorContent(prev => {
              const next = data.findingsHtml + (prev ? `<br/>${prev}` : '');
              editorContentRef.current = next;
              return next;
            });
            if (data.impression) {
              setImpression(prev => prev ? `${data.impression}\n\n${prev}` : data.impression!);
            }
            showToast('Extracted lab parameters ingested into patient report!');
          }}
        />
      )}
    </div>
  );
};
