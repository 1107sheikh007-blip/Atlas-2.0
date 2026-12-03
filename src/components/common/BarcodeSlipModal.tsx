import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { X, Printer, Barcode, ShieldAlert, Check, TestTube } from 'lucide-react';
import { CenterBranch, DiagnosticOrder } from '../../types';
import { printElement } from '../../utils/printUtility';
import { encodeCode128B, groupOrderTestsByTube } from '../../utils/barcodeGenerator';
import { formatPatientAgeDisplay } from '../../utils/dateUtils';

interface BarcodeSlipModalProps {
  order: DiagnosticOrder;
  center?: CenterBranch;
  onClose: () => void;
}

const VectorCode128Barcode: React.FC<{ value: string; height?: number }> = ({ value, height = 30 }) => {
  const { bars, totalWidth } = encodeCode128B(value);
  return (
    <svg
      viewBox={`0 0 ${totalWidth} ${height}`}
      width="100%"
      height={height}
      preserveAspectRatio="none"
      className="block mx-auto"
      aria-label={`Barcode ${value}`}
    >
      <rect x={0} y={0} width={totalWidth} height={height} fill="#ffffff" />
      {bars.map((bar, idx) => (
        <rect key={idx} x={bar.x} y={0} width={bar.width} height={height} fill="#000000" />
      ))}
    </svg>
  );
};

export const BarcodeSlipModal: React.FC<BarcodeSlipModalProps> = ({ order, center, onClose }) => {
  const tubeGroups = groupOrderTestsByTube(order.tests || []);
  const [selectedTubeIdx, setSelectedTubeIdx] = useState<'ALL' | number>('ALL');

  const handlePrintSlip = () => {
    printElement('printable-barcode-slip', {
      title: `Atlas_Barcode_${order.barcode}`,
      pageSize: '50mm 25mm',
      pageMargin: '1.5mm'
    });
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        handlePrintSlip();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, order.barcode]);

  const ageDisplay = formatPatientAgeDisplay(
    order.patient?.age,
    order.patient?.ageMonths,
    order.patient?.ageDays
  );
  const genderChar = order.patient?.gender ? order.patient.gender.charAt(0).toUpperCase() : 'M';
  const slipsToRender =
    selectedTubeIdx === 'ALL'
      ? tubeGroups
      : tubeGroups.filter((_, i) => i === selectedTubeIdx);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="barcode-modal-title"
        className="relative w-full max-w-lg bg-white border border-slate-200 rounded-3xl shadow-2xl overflow-hidden my-4"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-sky-50 border-b border-sky-100 text-slate-900 no-print">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-sky-100 text-sky-700 rounded-xl">
              <Barcode className="w-5 h-5" />
            </div>
            <div>
              <h3 id="barcode-modal-title" className="font-bold text-slate-900">
                Specimen Container &amp; Thermal Labels ({tubeGroups.length})
              </h3>
              <p className="text-xs text-slate-500">Order: {order.invoiceNumber}{center?.code ? ` • ${center.code}` : ''} • Standard 50×25mm</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Barcode Slip Modal"
            onClick={onClose}
            className="text-slate-500 hover:text-slate-900 p-1.5 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tube Selector Tabs when multiple specimen containers exist */}
        {tubeGroups.length > 1 && (
          <div className="px-6 pt-3 pb-1 flex flex-wrap gap-1.5 no-print bg-slate-50 border-b border-slate-100">
            <button
              type="button"
              onClick={() => setSelectedTubeIdx('ALL')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                selectedTubeIdx === 'ALL'
                  ? 'bg-sky-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
              }`}
            >
              Print All ({tubeGroups.length})
            </button>
            {tubeGroups.map((grp, idx) => (
              <button
                key={grp.tubeKey}
                type="button"
                onClick={() => setSelectedTubeIdx(idx)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                  selectedTubeIdx === idx
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <TestTube className="w-3 h-3" style={{ color: selectedTubeIdx === idx ? '#ffffff' : grp.capColorHex }} />
                <span>{grp.capColorName} ({grp.tests.length})</span>
              </button>
            ))}
          </div>
        )}

        {/* Barcode Body */}
        <div className="p-6 flex flex-col items-center">
          <div id="printable-barcode-slip" className="w-full space-y-3 flex flex-col items-center">
            {slipsToRender.map((grp, idx) => {
              const tubeCode = tubeGroups.length > 1
                ? `${order.barcode}-${grp.suffixCode}`
                : order.barcode;
              const qrPayload = JSON.stringify({
                b: tubeCode,
                inv: order.invoiceNumber,
                uhid: order.patientId,
                tube: grp.capColorName
              });
              return (
                <div
                  key={grp.tubeKey}
                  style={{ pageBreakAfter: idx < slipsToRender.length - 1 ? 'always' : 'auto' }}
                  className="bg-white text-black border border-slate-300 rounded-xl p-3 w-full max-w-[310px] shadow-xs font-mono text-left"
                >
                  <div className="flex items-start justify-between border-b border-slate-200 pb-1.5 mb-2 gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-black uppercase text-slate-900 truncate">
                        {order.patient.name}
                      </p>
                      <p className="text-[9px] text-slate-700 font-bold">
                        {ageDisplay} / {genderChar} • UHID: {order.patientId}
                      </p>
                      <p className="text-[9px] text-slate-600">
                        Bill: {order.invoiceNumber}
                      </p>
                    </div>
                    <div className="shrink-0 p-0.5 bg-white border border-slate-200 rounded">
                      <QRCodeSVG value={qrPayload} size={36} level="M" />
                    </div>
                  </div>

                  {/* Real Scannable Code128B Barcode */}
                  <div className="py-1 bg-white">
                    <VectorCode128Barcode value={tubeCode} height={32} />
                    <p className="text-center text-[10px] font-black tracking-widest mt-1 text-slate-900">
                      {tubeCode}
                    </p>
                  </div>

                  <div className="border-t border-slate-200 pt-1.5 mt-1.5 flex items-center justify-between gap-2 text-[9px]">
                    <span
                      className="px-1.5 py-0.5 rounded font-bold uppercase text-white shrink-0"
                      style={{ backgroundColor: grp.capColorHex }}
                    >
                      {grp.capColorName} • {grp.label}
                    </span>
                    <span className="truncate font-semibold text-slate-700">
                      {grp.tests.map(t => t.name).join(', ')}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 w-full p-3 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-2.5 text-xs text-amber-800 no-print">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p>
              <strong>Specimen Segregation:</strong> Distinct Code128B barcodes are generated per vacutainer/container type to prevent cross-tube contamination.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 w-full mt-5 no-print">
            <button
              type="button"
              onClick={handlePrintSlip}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-xl shadow-md transition-all cursor-pointer active:scale-95"
            >
              <Printer className="w-4 h-4" />
              Print Barcode Label{slipsToRender.length > 1 ? 's' : ''}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center justify-center gap-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md transition-all cursor-pointer active:scale-95"
            >
              <Check className="w-4 h-4" />
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
