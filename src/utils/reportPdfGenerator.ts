import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { CenterBranch, DiagnosticOrder, DiagnosticReport } from '../types';
import {
  buildLetterheadBottomHtml,
  buildLetterheadTopHtml,
  buildLetterheadWatermarkHtml,
} from '../components/common/AtlasLetterheadBlocks';
import { sanitizeClinicalHtml, escapeHtml } from './htmlSanitizer';
import { formatPatientAgeDisplay } from './dateUtils';

export interface GenerateReportPdfOptions {
  report: DiagnosticReport;
  order?: DiagnosticOrder;
  center?: CenterBranch;
  includeLetterhead?: boolean;
  isOnePageFit?: boolean;
  topMarginMm?: number;
}

export interface GeneratedPdfResult {
  pdf: jsPDF;
  blob: Blob;
  file: File;
  fileName: string;
  pageCount: number;
}

const MM_TO_PX = 3.7795275591;

/**
 * Splits a rendered findings container into non-overlapping HTML page chunks using
 * atomic block/table-row boundaries so table rows and lines are never sliced mid-pixel.
 */
function paginateHtmlBlocks(
  findingsHtml: string,
  firstPageMaxPx: number,
  nextPageMaxPx: number,
  bodyCss: string
): string[] {
  const measureWrap = document.createElement('div');
  measureWrap.style.position = 'fixed';
  measureWrap.style.left = '-14000px';
  measureWrap.style.top = '0';
  measureWrap.style.width = '698px';
  measureWrap.style.visibility = 'hidden';
  measureWrap.innerHTML = `<style>${bodyCss}</style><div class="atlas-offscreen-pdf-body">${findingsHtml}</div>`;
  document.body.appendChild(measureWrap);

  try {
    const bodyEl = measureWrap.querySelector('.atlas-offscreen-pdf-body') as HTMLElement | null;
    if (!bodyEl) return [findingsHtml];

    // Flatten big multi-row tables into individual row-table units if a single table exceeds one page
    const rawChildren = Array.from(bodyEl.children) as HTMLElement[];
    if (rawChildren.length === 0) return [findingsHtml];

    interface AtomicUnit {
      html: string;
      height: number;
      isPageBreak: boolean;
    }

    const units: AtomicUnit[] = [];
    for (const child of rawChildren) {
      if (child.tagName === 'HR' && child.getAttribute('data-page-break') === 'true') {
        units.push({ html: '', height: 0, isPageBreak: true });
        continue;
      }

      const rectH = Math.ceil(child.getBoundingClientRect().height || 18);
      if (child.tagName === 'TABLE' && rectH > Math.max(firstPageMaxPx, nextPageMaxPx) * 0.72) {
        const thead = child.querySelector('thead');
        const theadHtml = thead ? thead.outerHTML : '';
        const borderless = child.getAttribute('data-borderless');
        const tableAttr = borderless ? ` data-borderless="${borderless}"` : '';
        const rows = Array.from(child.querySelectorAll('tbody tr, :scope > tr')) as HTMLElement[];
        if (rows.length > 1) {
          rows.forEach((tr, rIdx) => {
            const trH = Math.ceil(tr.getBoundingClientRect().height || 24);
            const rowTable = `<table${tableAttr} style="margin:0 0 2px 0;">${rIdx === 0 ? theadHtml : ''}<tbody>${tr.outerHTML}</tbody></table>`;
            units.push({ html: rowTable, height: trH + (rIdx === 0 && thead ? 28 : 4), isPageBreak: false });
          });
          continue;
        }
      }

      units.push({ html: child.outerHTML, height: rectH + 4, isPageBreak: false });
    }

    const pages: string[] = [];
    let currentChunks: string[] = [];
    let currentHeight = 0;

    for (const unit of units) {
      if (unit.isPageBreak) {
        pages.push(currentChunks.join(''));
        currentChunks = [];
        currentHeight = 0;
        continue;
      }
      const limit = pages.length === 0 ? firstPageMaxPx : nextPageMaxPx;
      if (currentChunks.length > 0 && currentHeight + unit.height > limit) {
        pages.push(currentChunks.join(''));
        currentChunks = [unit.html];
        currentHeight = unit.height;
      } else {
        currentChunks.push(unit.html);
        currentHeight += unit.height;
      }
    }
    if (currentChunks.length > 0 || pages.length === 0) {
      pages.push(currentChunks.join(''));
    }
    return pages;
  } finally {
    measureWrap.remove();
  }
}

/**
 * Generates an A4 PDF of the clinical report using isolated hex HTML/CSS, sanitized clinical body,
 * atomic block/table-row pagination (preventing mid-row splits and Page 2+ margin bleed),
 * and full letterhead/watermark on every digital page.
 */
export async function generateOfficialReportPdf(
  options: GenerateReportPdfOptions
): Promise<GeneratedPdfResult> {
  const {
    report,
    order,
    center,
    includeLetterhead = true,
    isOnePageFit = true,
    topMarginMm = 48,
  } = options;

  let fontSize =
    report.fontSize && report.fontSize >= 10 && report.fontSize <= 28
      ? report.fontSize
      : Number(localStorage.getItem('atlas_report_font_size')) || 15;

  let lineHeight =
    report.lineHeight && report.lineHeight >= 1.0 && report.lineHeight <= 2.0
      ? report.lineHeight
      : Number(localStorage.getItem('atlas_editor_line_height')) || 1.2;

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

  const findingsHtml = sanitizeClinicalHtml(report.findingsHtml || '<p></p>');
  const hasHeadingInFindings = /<h[1-4]\b/i.test(findingsHtml);
  const plainBody = findingsHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const hasImpInBody = /\bimpression\b/i.test(plainBody);
  const hasAdvInBody = /\badv[\s.\-:]/i.test(plainBody) || /\badvice\b/i.test(plainBody);
  const impText = (report.impression || '').trim();
  const recText = (report.recommendations || '').trim();
  const showImp = Boolean(impText && !hasImpInBody);
  const showRec = Boolean(
    recText && !hasAdvInBody && recText.toLowerCase() !== 'clinical correlation suggested.'
  );

  const safeTestName =
    report.testName && report.testName !== 'Diagnostic Investigation'
      ? report.testName
      : order?.tests.map((t) => t.name).join(', ') || 'Diagnostic Investigation';

  const buildBodyCss = (fs: number, lh: number) => `
    .atlas-offscreen-pdf-body {
      font-family: 'Times New Roman', Georgia, Times, serif !important;
      font-size: ${fs}px !important;
      line-height: ${lh} !important;
      color: #000000 !important;
    }
    .atlas-offscreen-pdf-body u {
      text-decoration: underline !important;
      text-underline-offset: 2px;
    }
    .atlas-offscreen-pdf-body p {
      margin: 0 0 ${isOnePageFit ? '1px' : '2px'} 0 !important;
      line-height: ${lh} !important;
    }
    .atlas-offscreen-pdf-body p:empty,
    .atlas-offscreen-pdf-body p:has(> br:only-child) {
      height: ${isOnePageFit ? '7px' : '9px'} !important;
      min-height: ${isOnePageFit ? '7px' : '9px'} !important;
      line-height: ${isOnePageFit ? '7px' : '9px'} !important;
      margin: 0 !important;
    }
    .atlas-offscreen-pdf-body ul,
    .atlas-offscreen-pdf-body ol {
      margin: 2px 0 4px 0 !important;
      padding-left: 20px !important;
    }
    .atlas-offscreen-pdf-body li {
      margin-bottom: ${isOnePageFit ? '1px' : '2px'} !important;
      line-height: ${lh} !important;
    }
    .atlas-offscreen-pdf-body table {
      margin: 4px 0 6px 0 !important;
      width: 100% !important;
      border-collapse: collapse !important;
      border: 1px solid #000000 !important;
      font-size: 0.95em;
    }
    .atlas-offscreen-pdf-body th,
    .atlas-offscreen-pdf-body td {
      padding: ${isOnePageFit ? '3px 6px' : '4px 8px'} !important;
      border: 1px solid #000000 !important;
      vertical-align: top !important;
    }
    .atlas-offscreen-pdf-body th p,
    .atlas-offscreen-pdf-body td p {
      margin: 0 !important;
      line-height: 1.15 !important;
    }
    .atlas-offscreen-pdf-body th {
      background-color: #f8fafc !important;
      font-weight: 700 !important;
    }
    .atlas-offscreen-pdf-body table[data-borderless="true"],
    .atlas-offscreen-pdf-body table[data-borderless="true"] th,
    .atlas-offscreen-pdf-body table[data-borderless="true"] td {
      border: none !important;
      background-color: transparent !important;
      padding: 1px 8px 1px 0 !important;
    }
    .atlas-offscreen-pdf-body h2,
    .atlas-offscreen-pdf-body h3 {
      margin: 6px 0 6px 0 !important;
      font-weight: 700 !important;
      font-size: 1.07em !important;
      line-height: 1.25 !important;
    }
    .atlas-offscreen-pdf-body h4 {
      margin: 5px 0 3px 0 !important;
      font-weight: 700 !important;
      font-size: 1em !important;
    }
  `;

  // Calculate exact printable height budget for Page 1 & continuation pages
  const A4_PX_HEIGHT = 1123;
  const pageTopPx = includeLetterhead ? 132 : Math.round(topMarginMm * MM_TO_PX);
  const pageBottomPx = includeLetterhead ? 90 : Math.round((isOnePageFit ? 18 : 22) * MM_TO_PX);
  const demoAndTitlePx = (!hasHeadingInFindings ? 140 : 108);
  const signoffReservePx = (showImp ? 52 : 0) + (showRec ? 42 : 0) + 92;

  const firstPageBodyMax = Math.max(260, A4_PX_HEIGHT - pageTopPx - pageBottomPx - demoAndTitlePx - signoffReservePx);
  const nextPageBodyMax = Math.max(360, A4_PX_HEIGHT - pageTopPx - pageBottomPx - 110);

  let pageChunks = paginateHtmlBlocks(
    findingsHtml,
    firstPageBodyMax,
    nextPageBodyMax,
    buildBodyCss(fontSize, lineHeight)
  );

  // If 1-Page Fit is on and content spilled just slightly into page 2, shrink font proportionally instead of distorting aspect ratio
  if (isOnePageFit && pageChunks.length === 2) {
    const shrunkFont = Math.max(11, fontSize - 2);
    const shrunkLine = Math.max(1.08, Number((lineHeight - 0.08).toFixed(2)));
    const retryChunks = paginateHtmlBlocks(
      findingsHtml,
      firstPageBodyMax + 40,
      nextPageBodyMax,
      buildBodyCss(shrunkFont, shrunkLine)
    );
    if (retryChunks.length === 1) {
      fontSize = shrunkFont;
      lineHeight = shrunkLine;
      pageChunks = retryChunks;
    }
  }

  const resolvedSigSrc =
    report.doctorSignatureUrl && typeof window !== 'undefined' && !report.doctorSignatureUrl.startsWith('data:')
      ? new URL(report.doctorSignatureUrl, window.location.origin).href
      : report.doctorSignatureUrl;
  const resolvedSealSrc =
    report.doctorSealUrl && typeof window !== 'undefined' && !report.doctorSealUrl.startsWith('data:')
      ? new URL(report.doctorSealUrl, window.location.origin).href
      : report.doctorSealUrl;

  const demographicsStripHtml = `
    <div style="border-top:1px solid #000000;border-bottom:1px solid #000000;padding:6px 2px;margin-bottom:18px;font-family:'Times New Roman',Georgia,Times,serif;font-size:${Math.max(15.5, Math.min(18, fontSize + 1))}px;line-height:1.3;color:#000000;">
      <table style="width:100%;border-collapse:collapse;border:none;">
        <tbody>
          <tr>
            <td style="border:none;padding:1px 6px 1px 0;width:21%;font-weight:700;white-space:nowrap;vertical-align:top;">Patient's Name :-</td>
            <td style="border:none;padding:1px 10px 1px 0;width:47%;text-transform:uppercase;font-weight:600;vertical-align:top;">${escapeHtml(report.patientName || '')}</td>
            <td style="border:none;padding:1px 6px 1px 0;width:13%;font-weight:700;white-space:nowrap;vertical-align:top;">Age/Sex :-</td>
            <td style="border:none;padding:1px 0;width:19%;font-weight:600;white-space:nowrap;vertical-align:top;">${escapeHtml(ageDisplay)}</td>
          </tr>
          <tr>
            <td style="border:none;padding:1px 6px 1px 0;font-weight:700;white-space:nowrap;vertical-align:top;">Consultant By :-</td>
            <td style="border:none;padding:1px 10px 1px 0;text-transform:uppercase;font-weight:600;vertical-align:top;">${escapeHtml(order?.referringDoctorName || 'Self')}</td>
            <td style="border:none;padding:1px 6px 1px 0;font-weight:700;white-space:nowrap;vertical-align:top;">Date :-</td>
            <td style="border:none;padding:1px 0;font-weight:600;white-space:nowrap;vertical-align:top;">${escapeHtml(formattedDate)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  `;

  const signoffBlockHtml = `
    ${
      showImp
        ? `<div style="margin-top:8px;font-size:${fontSize}px;line-height:${lineHeight};color:#000000;font-weight:700;">IMPRESSION &ndash; <span style="white-space:pre-line;">${escapeHtml(impText)}</span></div>`
        : ''
    }
    ${
      showRec
        ? `<div style="margin-top:6px;font-size:${fontSize}px;line-height:${lineHeight};color:#000000;font-style:italic;"><span style="font-weight:600;">Adv.- </span><span style="white-space:pre-line;">${escapeHtml(recText)}</span></div>`
        : ''
    }
    <div style="margin-top:12px;padding-top:4px;display:flex;justify-content:flex-end;">
      <div style="text-align:center;min-width:175px;color:#000000;line-height:1.2;">
        ${
          resolvedSigSrc || resolvedSealSrc
            ? `<div style="display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:2px;max-height:42px;">
                ${resolvedSigSrc ? `<img src="${resolvedSigSrc}" alt="Signature" style="max-height:42px;object-fit:contain;" />` : ''}
                ${resolvedSealSrc ? `<img src="${resolvedSealSrc}" alt="Seal" style="max-height:42px;object-fit:contain;" />` : ''}
              </div>`
            : ''
        }
        <p style="margin:0;font-weight:700;font-size:${Math.max(12, fontSize - 1)}px;">${escapeHtml(report.doctorName || '')}</p>
        ${report.doctorSpecialty ? `<p style="margin:0;font-size:${Math.max(11, fontSize - 2)}px;">${escapeHtml(report.doctorSpecialty)}</p>` : ''}
        ${report.doctorRegistrationNo ? `<p style="margin:0;font-size:${Math.max(11, fontSize - 2)}px;">Reg. No. ${escapeHtml(report.doctorRegistrationNo)}</p>` : ''}
      </div>
    </div>
  `;

  const pdf = new jsPDF('p', 'mm', 'a4');
  const padH = '48px';
  const bodyCss = buildBodyCss(fontSize, lineHeight);
  const totalPages = pageChunks.length;

  for (let pIdx = 0; pIdx < totalPages; pIdx++) {
    const isFirstPage = pIdx === 0;
    const isLastPage = pIdx === totalPages - 1;
    const container = document.createElement('div');
    container.style.position = 'fixed';
    container.style.left = '-12000px';
    container.style.top = '0';
    container.style.width = '794px';
    container.style.height = '1123px';
    container.style.backgroundColor = '#ffffff';
    container.style.color = '#000000';
    container.style.fontFamily = "'Times New Roman', Georgia, Times, serif";
    container.style.display = 'flex';
    container.style.flexDirection = 'column';
    container.style.justifyContent = 'space-between';
    container.style.boxSizing = 'border-box';
    container.style.overflow = 'hidden';
    container.style.zIndex = '-1';

    const topSectionHtml = includeLetterhead
      ? `<div style="padding:18px ${padH} 0 ${padH};">${buildLetterheadTopHtml()}</div>`
      : `<div style="height:${Math.round(topMarginMm * MM_TO_PX)}px;padding:12px ${padH} 0 ${padH};box-sizing:border-box;">${
          !isFirstPage
            ? `<div style="font-size:11px;color:#475569;border-bottom:1px solid #cbd5e1;padding-bottom:3px;display:flex;justify-content:space-between;"><span><strong>${escapeHtml(report.patientName || '')}</strong> (${escapeHtml(ageDisplay)})</span><span>Page ${pIdx + 1} of ${totalPages}</span></div>`
            : ''
        }</div>`;

    const bottomSectionHtml = includeLetterhead
      ? `<div>${
          totalPages > 1
            ? `<div style="text-align:right;padding:0 ${padH} 4px ${padH};font-size:10px;color:#475569;">Page ${pIdx + 1} of ${totalPages}</div>`
            : ''
        }${buildLetterheadBottomHtml(center?.phone, center?.address)}</div>`
      : `<div style="height:${pageBottomPx}px;padding:4px ${padH} 8px ${padH};display:flex;justify-content:flex-end;align-items:flex-end;font-size:10px;color:#475569;">${
          totalPages > 1 ? `Page ${pIdx + 1} of ${totalPages}` : ''
        }</div>`;

    container.innerHTML = `
      <style>${bodyCss}</style>
      ${topSectionHtml}
      <div style="flex:1;position:relative;padding:${includeLetterhead ? '4px' : '0px'} ${padH} 8px ${padH};overflow:hidden;">
        ${includeLetterhead ? buildLetterheadWatermarkHtml() : ''}
        <div style="position:relative;z-index:1;">
          ${isFirstPage ? demographicsStripHtml : ''}
          ${
            isFirstPage && !hasHeadingInFindings
              ? `<h3 style="text-align:center;font-weight:700;text-decoration:underline;text-transform:uppercase;margin:6px 0;font-size:${fontSize + 1}px;color:#000000;">${escapeHtml(safeTestName)}</h3>`
              : ''
          }
          ${
            report.isAmended && isFirstPage
              ? `<div style="margin-bottom:8px;padding:4px 8px;border:1px solid #d97706;background:#fffbeb;color:#92400e;font-size:11px;font-weight:700;">AMENDED REPORT • Contains Post-Authorization Clinical Addendum</div>`
              : ''
          }
          <div class="atlas-offscreen-pdf-body">
            ${pageChunks[pIdx] || '<p></p>'}
          </div>
          ${isLastPage ? signoffBlockHtml : ''}
        </div>
      </div>
      ${bottomSectionHtml}
    `;

    document.body.appendChild(container);
    try {
      const imgs = Array.from(container.querySelectorAll('img'));
      await Promise.all(
        imgs.map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((resolve) => {
                img.onload = () => resolve();
                img.onerror = () => resolve();
              })
        )
      );

      const canvas = await html2canvas(container, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.92);
      if (pIdx > 0) pdf.addPage();
      pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297);
    } finally {
      container.remove();
    }
  }

  const cleanPatient = (report.patientName || 'Patient').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  const cleanTest = safeTestName.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 32).replace(/^_|_$/g, '');
  const fileName = `Atlas_Report_${cleanPatient}_${cleanTest || 'Report'}.pdf`;
  const blob = pdf.output('blob');
  const file = new File([blob], fileName, { type: 'application/pdf' });

  return { pdf, blob, file, fileName, pageCount: totalPages };
}

/**
 * Resolves a real clinical report associated with an order without fabricating fake results.
 */
export function resolveReportForOrder(
  _order: DiagnosticOrder,
  existingReport?: DiagnosticReport | null
): DiagnosticReport | null {
  return existingReport || null;
}

/**
 * Generates an official report PDF and delivers it for WhatsApp dispatch.
 */
export async function dispatchReportPdfAndWhatsApp(params: {
  report: DiagnosticReport;
  order?: DiagnosticOrder;
  center?: CenterBranch;
  whatsappUrl: string;
  includeLetterhead?: boolean;
  onStatus?: (message: string) => void;
}): Promise<GeneratedPdfResult> {
  const { report, order, center, whatsappUrl, includeLetterhead = true, onStatus } = params;
  const result = await generateOfficialReportPdf({
    report,
    order,
    center,
    includeLetterhead,
    isOnePageFit: true,
  });

  const isMobileDevice =
    typeof navigator !== 'undefined' && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);

  if (
    isMobileDevice &&
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [result.file] })
  ) {
    try {
      await navigator.share({
        title: `Atlas Report — ${report.patientName}`,
        text: `Dear ${report.patientName}, please find your Atlas Diagnostics report PDF attached.`,
        files: [result.file],
      });
      onStatus?.(`Shared official letterhead PDF (${result.fileName}) via share sheet.`);
      return result;
    } catch {
      // Fallback to direct download + wa.me below
    }
  }

  result.pdf.save(result.fileName);
  window.open(whatsappUrl, '_blank');
  onStatus?.(
    `Downloaded official letterhead PDF (${result.fileName}) — attach it into the opened WhatsApp chat!`
  );
  return result;
}

/**
 * Generates and downloads an official report PDF when an actual drafted/authorized report exists.
 */
export async function downloadOrderReportPdf(params: {
  order: DiagnosticOrder;
  report?: DiagnosticReport | null;
  center?: CenterBranch;
  includeLetterhead?: boolean;
  onStatus?: (message: string) => void;
}): Promise<GeneratedPdfResult> {
  const { order, report, center, includeLetterhead = true, onStatus } = params;
  const resolved = resolveReportForOrder(order, report);
  if (!resolved) {
    throw new Error(`No clinical report has been drafted or authorized yet for Bill #${order.invoiceNumber}.`);
  }
  const result = await generateOfficialReportPdf({
    report: resolved,
    order,
    center,
    includeLetterhead,
    isOnePageFit: true,
  });
  result.pdf.save(result.fileName);
  onStatus?.(`Downloaded official letterhead PDF (${result.fileName})`);
  return result;
}
