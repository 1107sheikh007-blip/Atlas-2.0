import React, { useRef, useState, useEffect, useLayoutEffect, useCallback } from 'react';
import { Printer, Download, X, Share2, FileText, Check, Settings2, Info } from 'lucide-react';
import { DiagnosticReport, DiagnosticOrder, CenterBranch } from '../../types';
import { ATLAS_LOGO_DATA_URI } from '../../assets/logo';
import { printElement } from '../../utils/printUtility';
import { sanitizeClinicalHtml } from '../../utils/htmlSanitizer';
import { formatPatientAgeDisplay } from '../../utils/dateUtils';
import {
  AtlasLetterheadTopHeader,
  AtlasLetterheadWatermark,
  AtlasLetterheadBottomFooter,
} from './AtlasLetterheadBlocks';
import {
  dispatchReportPdfAndWhatsApp,
  generateOfficialReportPdf,
} from '../../utils/reportPdfGenerator';

const MM_TO_PX = 3.7795275591;
const A4_WIDTH_PX = Math.round(210 * MM_TO_PX); // 794px
const A4_HEIGHT_PX = Math.round(297 * MM_TO_PX); // 1123px

interface ReportPrintViewProps {
  report: DiagnosticReport;
  order?: DiagnosticOrder;
  center: CenterBranch;
  onClose: () => void;
}

export const ReportPrintView: React.FC<ReportPrintViewProps> = ({
  report,
  order,
  center,
  onClose
}) => {
  const reportRef = useRef<HTMLDivElement>(null);
  const contentMeasureRef = useRef<HTMLDivElement>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isSendingWhatsApp, setIsSendingWhatsApp] = useState(false);
  const [dispatchBanner, setDispatchBanner] = useState<string | null>(null);
  const [previewZoom, setPreviewZoom] = useState<number>(0.75);
  const [measuredContentPx, setMeasuredContentPx] = useState<number>(500);

  // Include Official Atlas Digital Letterhead whenever exporting PDF or sending on WhatsApp
  const [includeLetterheadInPdf, setIncludeLetterheadInPdf] = useState<boolean>(() => {
    const saved = localStorage.getItem('atlas_pdf_include_letterhead');
    return saved !== null ? saved === 'true' : true;
  });

  // Print Mode: 'LETTERHEAD' (Pre-printed Diagnostic Stationery) vs 'PLAIN' (Digital Letterhead)
  const [printMode, setPrintMode] = useState<'LETTERHEAD' | 'PLAIN'>(() => {
    const saved = localStorage.getItem('atlas_report_print_mode');
    return (saved === 'PLAIN' || saved === 'LETTERHEAD') ? saved : 'LETTERHEAD';
  });

  // Top margin clearance for pre-printed letterhead in mm (Default: 48mm)
  const [topMarginMm, setTopMarginMm] = useState<number>(() => {
    const saved = localStorage.getItem('atlas_letterhead_top_margin');
    const parsed = Number(saved);
    return !isNaN(parsed) && parsed >= 40 && parsed <= 70 ? parsed : 48;
  });

  // 1-Page Fit mode (Auto compact spacing and font scaling so report fits on 1 page)
  const [isOnePageFit, setIsOnePageFit] = useState<boolean>(() => {
    const saved = localStorage.getItem('atlas_report_one_page_fit');
    return saved !== null ? saved === 'true' : true;
  });

  // Report Text Font Size in px
  const [reportFontSize, setReportFontSize] = useState<number>(() => {
    if (report.fontSize && report.fontSize >= 10 && report.fontSize <= 32) {
      return report.fontSize;
    }
    const saved = localStorage.getItem('atlas_report_font_size');
    const parsed = Number(saved);
    if (!isNaN(parsed) && parsed >= 10 && parsed <= 32) {
      return parsed;
    }
    const editorSaved = localStorage.getItem('atlas_editor_font_size');
    const editorParsed = Number(editorSaved);
    if (!isNaN(editorParsed) && editorParsed >= 10 && editorParsed <= 32) {
      return editorParsed;
    }
    return 15;
  });

  // Report Line Spacing (compact 1.18 - 1.22 matches Word / stationery sample)
  const [reportLineHeight, setReportLineHeight] = useState<number>(() => {
    if (report.lineHeight && report.lineHeight >= 1.0 && report.lineHeight <= 2.0) {
      return report.lineHeight;
    }
    const saved = localStorage.getItem('atlas_editor_line_height');
    const parsed = Number(saved);
    return !isNaN(parsed) && parsed >= 1.0 && parsed <= 2.0 ? parsed : 1.2;
  });

  useEffect(() => {
    localStorage.setItem('atlas_report_print_mode', printMode);
  }, [printMode]);

  useEffect(() => {
    localStorage.setItem('atlas_letterhead_top_margin', String(topMarginMm));
  }, [topMarginMm]);

  useEffect(() => {
    localStorage.setItem('atlas_report_one_page_fit', String(isOnePageFit));
  }, [isOnePageFit]);

  useEffect(() => {
    localStorage.setItem('atlas_report_font_size', String(reportFontSize));
    localStorage.setItem('atlas_editor_font_size', String(reportFontSize));
  }, [reportFontSize]);

  useEffect(() => {
    localStorage.setItem('atlas_editor_line_height', String(reportLineHeight));
  }, [reportLineHeight]);

  useEffect(() => {
    localStorage.setItem('atlas_pdf_include_letterhead', String(includeLetterheadInPdf));
  }, [includeLetterheadInPdf]);

  const effectiveTopMm = printMode === 'LETTERHEAD' ? topMarginMm : (isOnePageFit ? 10 : 12);
  const effectiveBottomMm = printMode === 'LETTERHEAD' ? (isOnePageFit ? 18 : 22) : (isOnePageFit ? 12 : 14);
  const printablePageHeightPx = Math.max(200, Math.round((297 - effectiveTopMm - effectiveBottomMm) * MM_TO_PX));
  const plainFooterAllowancePx = printMode === 'PLAIN' ? 92 : 0;
  const totalMeasuredHeightPx = measuredContentPx + plainFooterAllowancePx;
  const manualBreakCount = ((report.findingsHtml || '').match(/data-page-break="true"/gi) || []).length;
  const contentPages = Math.min(20, Math.max(1, Math.ceil((totalMeasuredHeightPx - 4) / printablePageHeightPx)));
  const totalPages = Math.min(20, Math.max(contentPages, 1 + manualBreakCount));
  const firstPageFillPct = Math.min(100, Math.round((totalMeasuredHeightPx / printablePageHeightPx) * 100));

  useLayoutEffect(() => {
    const el = contentMeasureRef.current;
    if (!el) return;
    const measure = () => {
      const h = Math.round(el.getBoundingClientRect().height || el.scrollHeight || 0);
      if (h > 0) setMeasuredContentPx(h);
    };
    measure();
    const obs = new ResizeObserver(measure);
    obs.observe(el);
    return () => obs.disconnect();
  }, [report.findingsHtml, reportFontSize, reportLineHeight, isOnePageFit, printMode, topMarginMm]);

  const handleAutoFitOnePage = () => {
    if (totalPages <= 1) return;
    setIsOnePageFit(true);
    setReportLineHeight(1.1);
    const ratio = printablePageHeightPx / Math.max(totalMeasuredHeightPx, 1);
    const estimatedFont = Math.max(10, Math.min(reportFontSize - 1, Math.floor(reportFontSize * Math.sqrt(ratio))));
    setReportFontSize(estimatedFont);
  };

  const handlePrint = useCallback(() => {
    if (printMode === 'LETTERHEAD') {
      printElement('printable-report', {
        title: '', // Empty title prevents Chromium/Edge from printing document title at page top
        pageSize: 'A4 portrait',
        pageMargin: `${topMarginMm}mm 14mm ${isOnePageFit ? 18 : 22}mm 14mm`
      });
    } else {
      printElement('printable-report', {
        title: '',
        pageSize: 'A4 portrait',
        pageMargin: isOnePageFit ? '10mm 14mm 12mm 14mm' : '12mm 14mm 14mm 14mm'
      });
    }
  }, [printMode, topMarginMm, isOnePageFit]);

  // ESC and Ctrl+P key handlers
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
        e.preventDefault();
        handlePrint();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, handlePrint]);

  const handleDownloadPdf = async () => {
    setIsGeneratingPdf(true);
    try {
      const effectiveReport: DiagnosticReport = {
        ...report,
        fontSize: reportFontSize,
        lineHeight: reportLineHeight,
      };
      const result = await generateOfficialReportPdf({
        report: effectiveReport,
        order,
        center,
        includeLetterhead: includeLetterheadInPdf,
        isOnePageFit,
        topMarginMm,
      });
      result.pdf.save(result.fileName);
      setDispatchBanner(
        `Saved ${result.fileName}${includeLetterheadInPdf ? ' (with Official Atlas Letterhead)' : ''}.`
      );
      setTimeout(() => setDispatchBanner(null), 5000);
    } catch (err) {
      console.error('PDF Generation failed', err);
      setDispatchBanner('PDF generation failed. Please try Print -> Save as PDF.');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleWhatsApp = async () => {
    let cleanPhone = (order?.patient?.phone || '').replace(/[^0-9]/g, '');
    if (cleanPhone.length === 10) cleanPhone = `91${cleanPhone}`;
    const safeTestTitle =
      (report.testName && report.testName !== 'Diagnostic Investigation' ? report.testName : '') ||
      (order?.tests.map((t) => t.name).join(', ') || 'Diagnostic Report');
    const clinicPhone = center?.phone || '91112-46208, 91112-46308';

    const msg = encodeURIComponent(
      `*ATLAS DIAGNOSTICS CENTRE*\n\n` +
      `Dear *${report.patientName}*,\n` +
      `Your diagnostic report for *${safeTestTitle}* is *Ready & Authorized*.\n\n` +
      `• *UHID:* ${report.patientId}\n` +
      `• *Authorized By:* ${report.doctorName}\n` +
      `• *Report Status:* Official Signed PDF Attached (with Letterhead)\n\n` +
      `For any query, please call: ${clinicPhone}.\n` +
      `_Thank you for choosing Atlas Diagnostics Centre._`
    );
    const whatsappUrl = `https://wa.me/${cleanPhone}?text=${msg}`;

    setIsSendingWhatsApp(true);
    try {
      const effectiveReport: DiagnosticReport = {
        ...report,
        fontSize: reportFontSize,
        lineHeight: reportLineHeight,
      };
      await dispatchReportPdfAndWhatsApp({
        report: effectiveReport,
        order,
        center,
        whatsappUrl,
        includeLetterhead: includeLetterheadInPdf,
        onStatus: (statusMsg) => {
          setDispatchBanner(statusMsg);
          setTimeout(() => setDispatchBanner(null), 8000);
        },
      });
    } catch (err) {
      console.error('WhatsApp PDF dispatch failed', err);
      window.open(whatsappUrl, '_blank');
    } finally {
      setIsSendingWhatsApp(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 backdrop-blur-sm p-2 sm:p-4 overflow-y-auto"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Container */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Clinical Report Print and PDF Preview"
        className="relative w-full max-w-5xl bg-slate-100 border border-slate-300 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[96vh]"
      >
        {/* Top Control Bar */}
        <div className="px-5 py-3 bg-white border-b border-slate-200 text-slate-900 no-print space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <img
                src={ATLAS_LOGO_DATA_URI}
                alt="Logo"
                className="h-8 w-auto object-contain rounded-md"
              />
              <div>
                <h3 className="font-bold text-slate-900 text-sm">A4 Print & Stationery Preview</h3>
                <p className="text-xs text-slate-500">Report ID: {report.id} • Paper: A4 (210 × 297 mm)</p>
              </div>

              {/* Prominent Live A4 Page Count Indicator */}
              <div className="flex items-center gap-1.5 ml-1">
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-extrabold border flex items-center gap-1.5 ${
                    totalPages === 1
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                      : 'bg-rose-50 text-rose-800 border-rose-300'
                  }`}
                >
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  {totalPages === 1
                    ? `Fits 1 A4 Page (${firstPageFillPct}%)`
                    : `${totalPages} A4 Pages Needed`}
                </span>
                {totalPages > 1 && (
                  <button
                    type="button"
                    onClick={handleAutoFitOnePage}
                    className="px-2.5 py-1 rounded-full text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white shadow-xs cursor-pointer"
                    title="Auto-shrink text size and spacing so the entire report & doctor seal fit on 1 A4 page"
                  >
                    Auto-Fit 1 Page
                  </button>
                )}
              </div>
            </div>
            
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleWhatsApp}
                disabled={isSendingWhatsApp}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-400 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-xs"
              >
                <Share2 className="w-3.5 h-3.5" />
                {isSendingWhatsApp ? 'Preparing PDF...' : 'WhatsApp + PDF'}
              </button>
              <button
                onClick={handlePrint}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-xs"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Report
              </button>
              <button
                onClick={handleDownloadPdf}
                disabled={isGeneratingPdf}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:bg-slate-400 text-white text-xs font-bold rounded-xl transition-colors shadow-xs cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {isGeneratingPdf ? 'Generating...' : 'PDF'}
              </button>
              <button
                onClick={onClose}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Letterhead Print Settings Bar */}
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            {/* Mode Selector */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-600">Print Paper:</span>
              <div className="inline-flex rounded-xl bg-slate-100 p-0.5 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setPrintMode('LETTERHEAD')}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    printMode === 'LETTERHEAD'
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Pre-Printed Letterhead
                </button>
                <button
                  type="button"
                  onClick={() => setPrintMode('PLAIN')}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    printMode === 'PLAIN'
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Plain Paper (Full Digital Header)
                </button>
              </div>
            </div>

            {/* Letterhead Margin Calibrator */}
            {printMode === 'LETTERHEAD' && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 font-bold flex items-center gap-1">
                  <Settings2 className="w-3.5 h-3.5 text-slate-400" /> Top Clearance:
                </span>
                <div className="inline-flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setTopMarginMm(prev => Math.max(42, prev - 2))}
                    className="px-1.5 py-0.5 hover:bg-white rounded text-xs font-black text-slate-700 cursor-pointer"
                    title="Decrease top margin"
                  >
                    -
                  </button>
                  <span className="text-xs font-mono font-bold text-sky-700 px-1">{topMarginMm} mm</span>
                  <button
                    type="button"
                    onClick={() => setTopMarginMm(prev => Math.min(65, prev + 2))}
                    className="px-1.5 py-0.5 hover:bg-white rounded text-xs font-black text-slate-700 cursor-pointer"
                    title="Increase top margin"
                  >
                    +
                  </button>
                </div>
                <div className="flex gap-1">
                  {[45, 48, 52].map(mm => (
                    <button
                      key={mm}
                      type="button"
                      onClick={() => setTopMarginMm(mm)}
                      className={`text-[10px] px-1.5 py-0.5 rounded font-bold transition-colors cursor-pointer ${
                        topMarginMm === mm ? 'bg-sky-100 text-sky-800 border border-sky-300 font-black' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {mm === 48 ? '48mm (Std)' : `${mm}mm`}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 1-Page Fit Mode Toggle */}
            <button
              type="button"
              onClick={() => {
                const next = !isOnePageFit;
                setIsOnePageFit(next);
                if (next && reportFontSize > 16) {
                  setReportFontSize(15);
                }
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                isOnePageFit
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300 shadow-2xs font-black'
                  : 'bg-white hover:bg-slate-50 text-slate-600 border-slate-300'
              }`}
              title="Auto compact spacing and font scaling so the complete report and doctor sign-off fit on 1 page"
            >
              <Check className={`w-3.5 h-3.5 ${isOnePageFit ? 'text-emerald-600' : 'text-slate-400'}`} />
              <span>1-Page Fit</span>
            </button>

            {/* Font Size & Line Spacing Adjuster */}
            <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200">
              <span className="text-xs text-slate-500 font-bold">Text Size:</span>
              <button
                type="button"
                onClick={() => setReportFontSize(prev => Math.max(10, prev - 1))}
                className="px-1.5 py-0.5 hover:bg-white rounded text-xs font-black text-slate-700 cursor-pointer"
                title="Decrease font size"
              >
                -
              </button>
              <span className="text-xs font-mono font-bold text-sky-700 px-1">{reportFontSize}px</span>
              <button
                type="button"
                onClick={() => setReportFontSize(prev => Math.min(28, prev + 1))}
                className="px-1.5 py-0.5 hover:bg-white rounded text-xs font-black text-slate-700 cursor-pointer"
                title="Increase font size"
              >
                +
              </button>
              <div className="flex gap-1 ml-1">
                {[11, 13, 14, 15, 16, 18].map(px => (
                  <button
                    key={px}
                    type="button"
                    onClick={() => setReportFontSize(px)}
                    className={`text-[10px] px-1.5 py-0.5 rounded font-bold transition-colors cursor-pointer ${
                      reportFontSize === px ? 'bg-sky-100 text-sky-800 border border-sky-300 font-black' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {px}px
                  </button>
                ))}
              </div>
              <div className="h-3.5 w-px bg-slate-300 mx-1" />
              <span className="text-xs text-slate-500 font-bold">Gap:</span>
              <select
                value={reportLineHeight}
                onChange={e => setReportLineHeight(Number(e.target.value))}
                aria-label="Line spacing"
                className="h-6 px-1.5 text-[11px] font-bold bg-white border border-slate-300 rounded text-slate-800 focus:outline-none cursor-pointer"
              >
                <option value={1.1}>Tight (1.1)</option>
                <option value={1.2}>Word (1.2)</option>
                <option value={1.35}>Normal (1.35)</option>
                <option value={1.5}>Wide (1.5)</option>
              </select>
              <div className="h-3.5 w-px bg-slate-300 mx-1" />
              <span className="text-xs text-slate-500 font-bold">Zoom:</span>
              <select
                value={previewZoom}
                onChange={e => setPreviewZoom(Number(e.target.value))}
                aria-label="A4 Preview Zoom"
                className="h-6 px-1.5 text-[11px] font-bold bg-white border border-slate-300 rounded text-slate-800 focus:outline-none cursor-pointer"
              >
                <option value={0.65}>65% (Full A4)</option>
                <option value={0.75}>75%</option>
                <option value={0.85}>85%</option>
                <option value={1}>100%</option>
              </select>
            </div>

            {/* PDF / WhatsApp Digital Letterhead Toggle */}
            <label
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer transition-all ${
                includeLetterheadInPdf
                  ? 'bg-sky-50 text-sky-900 border-sky-300'
                  : 'bg-slate-50 text-slate-600 border-slate-300'
              }`}
              title="Automatically include official Atlas Diagnostics header, watermark, and footer whenever exporting PDF or sending on WhatsApp"
            >
              <input
                type="checkbox"
                checked={includeLetterheadInPdf}
                onChange={(e) => setIncludeLetterheadInPdf(e.target.checked)}
                className="rounded accent-sky-600 cursor-pointer"
              />
              <span>Include Official Letterhead in PDF / WA</span>
            </label>
          </div>

          {dispatchBanner && (
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-emerald-900 bg-emerald-50 px-3 py-2 rounded-xl border border-emerald-300">
              <span>{dispatchBanner}</span>
              <button
                type="button"
                onClick={() => setDispatchBanner(null)}
                className="text-emerald-700 hover:text-emerald-950 font-bold cursor-pointer"
              >
                ×
              </button>
            </div>
          )}

          {/* Browser Tip Notice */}
          <div className="flex items-center gap-1.5 text-[11px] text-amber-700 bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-200">
            <Info className="w-3.5 h-3.5 shrink-0 text-amber-600" />
            <span>
              <strong>Chrome / Edge Print Setting:</strong> In the browser print dialog, uncheck <em>"Headers and footers"</em> to avoid printing web URLs or timestamps on the paper.
            </span>
          </div>
        </div>

        {/* Scrollable True A4 Paper Document Area */}
        <div className="flex-1 overflow-auto p-4 sm:p-6 bg-slate-300/75 flex justify-center items-start">
          <div id="atlas-preview-zoom-wrap" style={{ zoom: previewZoom }} className="shrink-0">
            <div
              ref={reportRef}
              id="printable-report"
              style={{
                width: `${A4_WIDTH_PX}px`,
                minHeight: `${totalPages * A4_HEIGHT_PX}px`,
                paddingLeft: '52px',
                paddingRight: '52px',
                fontSize: `${reportFontSize}px`,
                lineHeight: reportLineHeight,
                fontFamily: "'Times New Roman', Georgia, Times, serif",
              }}
              className="relative bg-white text-black py-4 shadow-[0_6px_28px_rgba(15,23,42,0.22)] flex flex-col shrink-0 border border-slate-300"
            >
              {/* Exact Stationery Typography & Compact Group Spacing */}
              <style dangerouslySetInnerHTML={{ __html: `
                #printable-report {
                  font-family: 'Times New Roman', Georgia, Times, serif !important;
                  color: #000000 !important;
                }
                .report-content-body {
                  font-family: 'Times New Roman', Georgia, Times, serif !important;
                  font-size: ${reportFontSize}px !important;
                  line-height: ${reportLineHeight} !important;
                  color: #000000 !important;
                }
                .report-content-body u {
                  text-decoration: underline !important;
                  text-underline-offset: 2px;
                }
                .report-content-body p {
                  margin: 0 0 ${isOnePageFit ? '1px' : '2px'} 0 !important;
                  line-height: ${reportLineHeight} !important;
                }
                .report-content-body p:empty,
                .report-content-body p:has(> br:only-child) {
                  height: ${isOnePageFit ? '7px' : '9px'} !important;
                  min-height: ${isOnePageFit ? '7px' : '9px'} !important;
                  line-height: ${isOnePageFit ? '7px' : '9px'} !important;
                  margin: 0 !important;
                }
                .report-content-body ul,
                .report-content-body ol {
                  margin: 2px 0 4px 0 !important;
                  padding-left: 20px !important;
                }
                .report-content-body li {
                  margin-bottom: ${isOnePageFit ? '1px' : '2px'} !important;
                  line-height: ${reportLineHeight} !important;
                }
                .report-content-body table {
                  margin: 4px 0 6px 0 !important;
                  width: 100% !important;
                  border-collapse: collapse !important;
                  border: 1px solid #000000 !important;
                  font-size: 0.95em;
                }
                .report-content-body th,
                .report-content-body td {
                  padding: ${isOnePageFit ? '3px 6px' : '4px 8px'} !important;
                  border: 1px solid #000000 !important;
                  vertical-align: top !important;
                }
                .report-content-body th p,
                .report-content-body td p {
                  margin: 0 !important;
                  line-height: 1.15 !important;
                }
                .report-content-body th {
                  background-color: #f8fafc !important;
                  font-weight: 700 !important;
                }
                .report-content-body table[data-borderless="true"],
                .report-content-body table[data-borderless="true"] th,
                .report-content-body table[data-borderless="true"] td {
                  border: none !important;
                  background-color: transparent !important;
                  padding: 1px 8px 1px 0 !important;
                }
                .report-content-body h2,
                .report-content-body h3 {
                  margin: 6px 0 6px 0 !important;
                  font-weight: 700 !important;
                  font-size: 1.07em !important;
                  line-height: 1.25 !important;
                }
                .report-content-body h4 {
                  margin: 5px 0 3px 0 !important;
                  font-weight: 700 !important;
                  font-size: 1em !important;
                }
                .report-content-body hr[data-page-break="true"] {
                  border: none;
                  border-top: 1px dashed #94a3b8;
                  margin: 6px 0;
                  page-break-after: always !important;
                  break-after: page !important;
                }
                .doctor-signoff-block,
                .report-signature-block {
                  page-break-inside: avoid !important;
                  break-inside: avoid !important;
                }
                .report-impression-box {
                  page-break-inside: avoid !important;
                  break-inside: avoid !important;
                }
              ` }} />

              {/* Visual A4 Sheet Boundary Guides on Screen (Hidden in Actual Print & PDF) */}
              {Array.from({ length: totalPages }, (_, pageIdx) => {
                const pageBottomY =
                  (pageIdx + 1) * A4_HEIGHT_PX - Math.round(effectiveBottomMm * MM_TO_PX);
                const pageEndY = (pageIdx + 1) * A4_HEIGHT_PX;
                return (
                  <React.Fragment key={pageIdx}>
                    <div
                      style={{ top: `${pageBottomY}px` }}
                      className="no-print pointer-events-none select-none absolute left-0 right-0 z-10 border-t border-dashed border-sky-400/80"
                    >
                      <span className="absolute right-3 -top-2.5 bg-sky-50 text-sky-800 border border-sky-200 px-1.5 py-0.5 rounded text-[9px] font-sans font-bold">
                        Bottom Stationery Margin ({effectiveBottomMm}mm) — Page {pageIdx + 1} End
                      </span>
                    </div>
                    {pageIdx < totalPages - 1 && (
                      <div
                        style={{ top: `${pageEndY}px` }}
                        className="no-print pointer-events-none select-none absolute left-0 right-0 z-10 border-t-4 border-slate-300"
                      >
                        <span className="block text-center -mt-3 mx-auto w-fit bg-slate-700 text-white px-3 py-0.5 rounded-full text-[10px] font-sans font-bold shadow">
                          A4 Sheet Break — Page {pageIdx + 2} Starts Below
                        </span>
                      </div>
                    )}
                  </React.Fragment>
                );
              })}

              {/* 1. Pre-Printed Letterhead Top Clearance (Hidden during print where @page handles margin) */}
              {printMode === 'LETTERHEAD' && (
                <div
                  className="no-print mb-2 px-4 border-2 border-dashed border-sky-300 rounded-xl bg-sky-50/70 text-center select-none flex flex-col items-center justify-center shrink-0"
                  style={{ height: `${Math.round(topMarginMm * MM_TO_PX)}px` }}
                >
                  <div className="flex items-center gap-2 text-sky-900 font-extrabold text-xs">
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span>PRE-PRINTED LETTERHEAD SPACE ({topMarginMm}mm Clearance)</span>
                  </div>
                  <p className="text-[11px] text-sky-700 mt-1 max-w-md">
                    Physical stationery header occupies this space during print. Printable area starts immediately below.
                  </p>
                </div>
              )}

              {/* Outer Paper Flex Wrapper (stretches to A4 page height; never measured directly to avoid ResizeObserver feedback loop) */}
              <div className="relative flex flex-col flex-1 justify-between">
                {printMode === 'PLAIN' && <AtlasLetterheadWatermark />}

                {/* Measure ONLY the natural flex-none clinical content block */}
                <div ref={contentMeasureRef} className="relative z-10 flex flex-col flex-none">
                  {printMode === 'PLAIN' && <AtlasLetterheadTopHeader />}

                {/* 2. Exact Stationery Patient Demographics Strip */}
                {(() => {
                  const rawDate = order?.sampleCollectedAt || order?.createdAt;
                  const dt = rawDate ? new Date(rawDate) : new Date();
                  const formattedDate = `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`;
                  const gNorm = (report.patientGender || '').trim().toUpperCase();
                  const genderChar = gNorm.startsWith('F') ? 'F' : gNorm.startsWith('M') ? 'M' : gNorm;
                  const patientAgeStr = formatPatientAgeDisplay(
                    order?.patient?.age ?? report.patientAge,
                    order?.patient?.ageMonths,
                    order?.patient?.ageDays
                  );
                  const ageDisplay = `${patientAgeStr}/${genderChar}`;

                  const patFontSize = Math.max(15.5, Math.min(18, reportFontSize + 1));

                  return (
                    <div
                      className="border-t border-b border-black py-1.5 px-0.5 text-black"
                      style={{
                        fontFamily: "'Times New Roman', Georgia, Times, serif",
                        fontSize: `${patFontSize}px`,
                        lineHeight: 1.3,
                        marginBottom: '22px',
                      }}
                    >
                      <table style={{ width: '100%', borderCollapse: 'collapse', border: 'none' }}>
                        <tbody>
                          <tr>
                            <td style={{ border: 'none', padding: '1px 6px 1px 0', width: '21%', fontWeight: 700, whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                              Patient&apos;s Name :-
                            </td>
                            <td style={{ border: 'none', padding: '1px 10px 1px 0', width: '47%', textTransform: 'uppercase', fontWeight: 600, verticalAlign: 'top' }}>
                              {report.patientName}
                            </td>
                            <td style={{ border: 'none', padding: '1px 6px 1px 0', width: '13%', fontWeight: 700, whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                              Age/Sex :-
                            </td>
                            <td style={{ border: 'none', padding: '1px 0', width: '19%', fontWeight: 600, whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                              {ageDisplay}
                            </td>
                          </tr>
                          <tr>
                            <td style={{ border: 'none', padding: '1px 6px 1px 0', fontWeight: 700, whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                              Consultant By :-
                            </td>
                            <td style={{ border: 'none', padding: '1px 10px 1px 0', textTransform: 'uppercase', fontWeight: 600, verticalAlign: 'top' }}>
                              {order?.referringDoctorName || 'Self'}
                            </td>
                            <td style={{ border: 'none', padding: '1px 6px 1px 0', fontWeight: 700, whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                              Date :-
                            </td>
                            <td style={{ border: 'none', padding: '1px 0', fontWeight: 600, whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                              {formattedDate}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  );
                })()}

                {/* 3. Fallback Title ONLY when body HTML lacks an investigation heading */}
                {!/<h[1-4]\b/i.test(report.findingsHtml || '') && (
                  <h3
                    className="text-center font-bold underline uppercase my-1.5 text-black"
                    style={{
                      fontFamily: "'Times New Roman', Georgia, Times, serif",
                      fontSize: `${reportFontSize + 1}px`,
                    }}
                  >
                    {report.testName}
                  </h3>
                )}

                {report.isAmended && (
                  <div className="mb-2 px-2.5 py-1 border border-amber-500 bg-amber-50 text-amber-900 text-[11px] font-bold rounded">
                    AMENDED REPORT — Contains post-authorization addendum
                    {report.amendments && report.amendments.length > 0 && (
                      <span className="font-normal ml-1.5">
                        ({report.amendments[report.amendments.length - 1].reason})
                      </span>
                    )}
                  </div>
                )}

                {/* 4. Findings HTML Body */}
                <div
                  className="report-content-body text-black max-w-none"
                  style={{
                    fontSize: `${reportFontSize}px`,
                    lineHeight: reportLineHeight,
                    fontFamily: "'Times New Roman', Georgia, Times, serif",
                  }}
                  dangerouslySetInnerHTML={{ __html: sanitizeClinicalHtml(report.findingsHtml) }}
                />

                {/* 5 & 6. External Impression / Adv. ONLY if not already present inside findingsHtml */}
                {(() => {
                  const plainBody = (report.findingsHtml || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
                  const hasImpInBody = /\bimpression\b/i.test(plainBody);
                  const hasAdvInBody = /\badv[\s.\-:]/i.test(plainBody) || /\badvice\b/i.test(plainBody);
                  const impText = (report.impression || '').trim();
                  const recText = (report.recommendations || '').trim();
                  const showImp = Boolean(impText && !hasImpInBody);
                  const showRec = Boolean(recText && !hasAdvInBody && recText.toLowerCase() !== 'clinical correlation suggested.');

                  return (
                    <>
                      {showImp && (
                        <div
                          className="report-impression-box mt-2 text-black"
                          style={{
                            fontFamily: "'Times New Roman', Georgia, Times, serif",
                            fontSize: `${reportFontSize}px`,
                            lineHeight: reportLineHeight,
                            breakInside: 'avoid',
                            pageBreakInside: 'avoid',
                          }}
                        >
                          <span className="font-bold">IMPRESSION &ndash; </span>
                          <span className="font-bold whitespace-pre-line">{impText}</span>
                        </div>
                      )}
                      {showRec && (
                        <div
                          className="report-impression-box mt-1.5 text-black italic"
                          style={{
                            fontFamily: "'Times New Roman', Georgia, Times, serif",
                            fontSize: `${reportFontSize}px`,
                            lineHeight: reportLineHeight,
                            breakInside: 'avoid',
                            pageBreakInside: 'avoid',
                          }}
                        >
                          <span className="font-semibold">Adv.- </span>
                          <span className="whitespace-pre-line">{recText}</span>
                        </div>
                      )}
                    </>
                  );
                })()}

                {/* 7. Compact Single-Page Authorizing Doctor Sign-off Block */}
                <div
                  className="doctor-signoff-block report-signature-block mt-3 pt-1 flex justify-end"
                  style={{
                    fontFamily: "'Times New Roman', Georgia, Times, serif",
                    breakInside: 'avoid',
                    pageBreakInside: 'avoid',
                  }}
                >
                  <div className="text-center min-w-[175px] text-black leading-tight">
                    {(report.doctorSignatureUrl || report.doctorSealUrl) && (
                      <div className="flex items-center justify-center gap-2 mb-0.5 max-h-10">
                        {report.doctorSignatureUrl && (
                          <img src={report.doctorSignatureUrl} alt="Signature" className="max-h-10 object-contain" />
                        )}
                        {report.doctorSealUrl && (
                          <img src={report.doctorSealUrl} alt="Seal" className="max-h-10 object-contain" />
                        )}
                      </div>
                    )}
                    <p className="font-bold text-black leading-tight" style={{ fontSize: `${Math.max(12, reportFontSize - 1)}px` }}>
                      {report.doctorName}
                    </p>
                    {report.doctorSpecialty && (
                      <p className="text-black font-normal leading-tight" style={{ fontSize: `${Math.max(11, reportFontSize - 2)}px` }}>
                        {report.doctorSpecialty}
                      </p>
                    )}
                    {report.doctorRegistrationNo && (
                      <p className="text-black font-normal leading-tight" style={{ fontSize: `${Math.max(11, reportFontSize - 2)}px` }}>
                        Reg. No. {report.doctorRegistrationNo}
                      </p>
                    )}
                  </div>
                </div>

                </div>

                {/* Official Bottom Stationery Footer (Only displayed in Plain Paper / Full Digital mode) */}
                {printMode === 'PLAIN' && (
                  <div className="relative z-10 mt-6">
                    <AtlasLetterheadBottomFooter phone={center.phone} />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
