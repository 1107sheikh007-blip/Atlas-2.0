/**
 * ATLAS DIAGNOSTICS CENTER & IMAGING HUB
 * Enterprise Printing Engine
 * 
 * Solves Chromium / Edge print preview clipping caused by modal dialogs
 * (position: fixed, overflow: hidden, max-height constraints).
 * Prints through an isolated invisible iframe with exact color adjustment
 * and A4 / thermal paper dimensions.
 */

export interface PrintOptions {
  title?: string;
  pageSize?: string; // 'A4 portrait', '50mm 25mm', etc.
  pageMargin?: string; // '10mm 12mm', '2mm', etc.
}

export const printElement = (
  elementOrId: string | HTMLElement,
  options: PrintOptions | string = {}
) => {
  const opts: PrintOptions = typeof options === 'string' ? { title: options } : options;
  const title = opts.title !== undefined ? opts.title : 'Atlas Diagnostics Center Document';
  const pageSize = opts.pageSize || 'A4 portrait';
  const pageMargin = opts.pageMargin || '10mm 12mm';

  let element: HTMLElement | null = null;
  if (typeof elementOrId === 'string') {
    element = document.getElementById(elementOrId);
  } else {
    element = elementOrId;
  }

  if (!element) {
    console.warn(`[Atlas Print Engine] Target element not found:`, elementOrId);
    window.print();
    return;
  }

  // Remove any stale print iframes
  const existingIframe = document.getElementById('atlas-print-iframe');
  if (existingIframe) {
    existingIframe.remove();
  }

  // Create an invisible, isolated iframe
  const iframe = document.createElement('iframe');
  iframe.id = 'atlas-print-iframe';
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    console.warn('[Atlas Print Engine] Unable to access iframe document. Falling back to window.print()');
    window.print();
    return;
  }

  // Extract all stylesheets and style tags from current page
  const headElements = document.querySelectorAll('link[rel="stylesheet"], style');
  let stylesHtml = '';
  headElements.forEach(el => {
    stylesHtml += el.outerHTML;
  });

  const originBase = typeof window !== 'undefined' && window.location?.origin ? `<base href="${window.location.origin}/" />` : '';

  doc.open();
  doc.write(`
    <!DOCTYPE html>
    <html lang="en">
      <head>
        ${originBase}
        <title>${title}</title>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet">
        ${stylesHtml}
        <style>
          @page {
            size: ${pageSize};
            margin: ${pageMargin};
          }
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            box-sizing: border-box !important;
          }
          html, body {
            background-color: #ffffff !important;
            color: #000000 !important;
            margin: 0 !important;
            padding: 0 !important;
            font-family: 'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
          }
          .no-print {
            display: none !important;
          }
          .atlas-print-container,
          .atlas-print-container *:not([data-clinical-flag]):not([data-tube-cap]),
          #printable-invoice,
          #printable-invoice *:not([data-clinical-flag]):not([data-tube-cap]),
          #printable-report,
          #printable-report *:not([data-clinical-flag]):not([data-tube-cap]),
          #printable-barcode-slip,
          #printable-barcode-slip *:not([data-clinical-flag]):not([data-tube-cap]),
          #mis-report-printable-area,
          #mis-report-printable-area *:not([data-clinical-flag]):not([data-tube-cap]) {
            color: #000000 !important;
            -webkit-text-fill-color: #000000 !important;
          }
          .atlas-print-container {
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 auto !important;
            padding: 0 !important;
            background: #ffffff !important;
            overflow: visible !important;
            box-shadow: none !important;
            border: none !important;
            zoom: 0.90 !important;
            transform-origin: top center !important;
          }
          .atlas-print-container.is-printable-report,
          .atlas-print-container.is-printable-report * {
            zoom: 1 !important;
          }
          .atlas-print-container.is-printable-report {
            font-family: 'Times New Roman', Georgia, Times, serif !important;
          }
          #printable-report,
          #printable-report * {
            zoom: 1 !important;
          }
          #printable-report {
            display: block !important;
            width: 100% !important;
            height: auto !important;
            min-height: auto !important;
            max-height: none !important;
            overflow: visible !important;
            page-break-inside: auto !important;
            font-family: 'Times New Roman', Georgia, Times, serif !important;
            color: #000000 !important;
          }
          .report-content-body {
            display: block !important;
            height: auto !important;
            max-height: none !important;
            overflow: visible !important;
            page-break-inside: auto !important;
            font-family: 'Times New Roman', Georgia, Times, serif !important;
            color: #000000 !important;
          }
          .report-content-body p {
            margin-top: 0;
            margin-bottom: 1.5px;
            line-height: 1.2;
            page-break-inside: avoid !important;
          }
          .report-content-body p:empty,
          .report-content-body p:has(> br:only-child) {
            height: 7px;
            min-height: 7px;
            line-height: 7px;
            margin: 0;
          }
          .report-content-body ul,
          .report-content-body ol {
            margin-top: 2px;
            margin-bottom: 4px;
            padding-left: 20px;
            page-break-inside: auto !important;
          }
          .report-content-body li {
            margin-bottom: 1.5px;
            line-height: 1.2;
            page-break-inside: avoid !important;
          }
          .report-content-body table {
            margin-top: 4px;
            margin-bottom: 6px;
            width: 100% !important;
            border-collapse: collapse !important;
            border: 1px solid #000000 !important;
            page-break-inside: auto !important;
          }
          .report-content-body tr {
            page-break-inside: avoid !important;
          }
          .report-content-body th,
          .report-content-body td {
            padding: 3px 6px;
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
          .report-content-body u {
            text-decoration: underline !important;
            text-underline-offset: 2px;
          }
          .report-content-body hr[data-page-break="true"] {
            border: none !important;
            height: 0 !important;
            margin: 0 !important;
            page-break-after: always !important;
            break-after: page !important;
          }
          .report-content-body h2,
          .report-content-body h3,
          .report-content-body h4 {
            margin-top: 5px;
            margin-bottom: 4px;
            page-break-inside: avoid !important;
            page-break-after: avoid !important;
          }
          .report-impression-box,
          .doctor-signoff-block,
          .report-signature-block {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          table {
            border-collapse: collapse !important;
            width: 100% !important;
          }
          tr {
            page-break-inside: avoid !important;
          }
          img {
            max-width: 100%;
          }
          img.atlas-brand-logo,
          [data-brand-logo="true"],
          .atlas-brand-logo {
            width: 48px !important;
            height: 48px !important;
            max-width: 48px !important;
            max-height: 48px !important;
            min-width: 48px !important;
            min-height: 48px !important;
            object-fit: contain !important;
            display: inline-block !important;
          }
        </style>
      </head>
      <body>
        <div class="atlas-print-container ${element.id === 'printable-report' ? 'is-printable-report' : ''}">
          ${element.innerHTML}
        </div>
      </body>
    </html>
  `);
  doc.close();

  let printed = false;
  const executePrintOnce = () => {
    if (printed) return;
    printed = true;
    const win = iframe.contentWindow;
    const cleanup = () => {
      try { iframe.remove(); } catch {}
    };
    try {
      win?.addEventListener?.('afterprint', cleanup, { once: true });
      win?.focus();
      win?.print();
    } catch (err) {
      console.error('[Atlas Print Engine] Print execution failed:', err);
      window.print();
    } finally {
      // Generous fallback timeout so print preview stays alive if user takes > 4s
      setTimeout(cleanup, 60000);
    }
  };

  // Wait for both stylesheet <link> tags AND embedded images to decode before triggering print
  const styleLinks = Array.from(doc.querySelectorAll('link[rel="stylesheet"]')) as HTMLLinkElement[];
  const images = Array.from(doc.images);
  const pendingWaiters: Array<Promise<void>> = [
    ...styleLinks.map(
      link =>
        new Promise<void>(resolve => {
          if (link.sheet) {
            resolve();
            return;
          }
          link.addEventListener('load', () => resolve(), { once: true });
          link.addEventListener('error', () => resolve(), { once: true });
        })
    ),
    ...images.map(
      img =>
        new Promise<void>(resolve => {
          if (img.complete) {
            resolve();
            return;
          }
          img.addEventListener('load', () => resolve(), { once: true });
          img.addEventListener('error', () => resolve(), { once: true });
        })
    )
  ];

  if (pendingWaiters.length === 0) {
    setTimeout(executePrintOnce, 120);
  } else {
    Promise.all(pendingWaiters).then(() => {
      setTimeout(executePrintOnce, 120);
    });
    // Single guarded fallback timeout if any external stylesheet/image stalls
    setTimeout(executePrintOnce, 1500);
  }
};
