import React from 'react';
import { ATLAS_LOGO_DATA_URI } from '../../assets/logo';

const DOT_ROWS = [0, 1, 2];
const DOT_COLS = [0, 1, 2, 3, 4, 5, 6];

export const AtlasLetterheadTopHeader: React.FC = () => {
  return (
    <div
      style={{
        width: '100%',
        paddingBottom: '6px',
        marginBottom: '6px',
        borderBottom: '2.5px solid #164e63',
        fontFamily: "'Times New Roman', Georgia, Times, serif",
        color: '#2c3e55',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
        }}
      >
        {/* Circular Emblem */}
        <img
          src={ATLAS_LOGO_DATA_URI}
          alt="Atlas Diagnostics Centre"
          style={{
            width: '72px',
            height: '72px',
            objectFit: 'contain',
            flexShrink: 0,
            borderRadius: '9999px',
          }}
        />

        {/* Brand Title */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span
              style={{
                fontSize: '50px',
                fontWeight: 900,
                letterSpacing: '2px',
                lineHeight: 0.95,
                color: '#34495e',
                fontFamily: "'Times New Roman', Georgia, serif",
              }}
            >
              ATLAS
            </span>

            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <span
                style={{
                  fontSize: '23px',
                  fontWeight: 800,
                  lineHeight: 1.05,
                  color: '#374151',
                  fontFamily: "Calibri, 'Segoe UI', Arial, sans-serif",
                }}
              >
                Diagnostics
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  style={{
                    fontSize: '23px',
                    fontWeight: 800,
                    lineHeight: 1.05,
                    color: '#374151',
                    fontFamily: "Calibri, 'Segoe UI', Arial, sans-serif",
                  }}
                >
                  Centre
                </span>
                {/* Signature 3x7 Dot Accent */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '2px' }}>
                  {DOT_ROWS.map((r) => (
                    <div key={r} style={{ display: 'flex', gap: '3px' }}>
                      {DOT_COLS.map((c) => (
                        <span
                          key={c}
                          style={{
                            width: '3.5px',
                            height: '3.5px',
                            borderRadius: '1px',
                            backgroundColor: '#475569',
                            display: 'inline-block',
                          }}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div
            style={{
              textAlign: 'right',
              paddingRight: '8px',
              marginTop: '2px',
              fontSize: '15px',
              fontWeight: 700,
              color: '#334155',
              letterSpacing: '0.3px',
              fontFamily: "'Times New Roman', Georgia, Times, serif",
            }}
          >
            Clarity in Every Image... !
          </div>
        </div>
      </div>
    </div>
  );
};

export const AtlasLetterheadWatermark: React.FC = () => {
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        userSelect: 'none',
        zIndex: 0,
      }}
    >
      <img
        src={ATLAS_LOGO_DATA_URI}
        alt=""
        style={{
          width: '290px',
          height: '290px',
          objectFit: 'contain',
          opacity: 0.11,
        }}
      />
    </div>
  );
};

export const AtlasLetterheadBottomFooter: React.FC<{ phone?: string }> = ({ phone }) => {
  const displayPhone = phone && phone.trim() ? phone : '91112-46208, 91112-46308';
  return (
    <div
      style={{
        width: '100%',
        borderTop: '2px solid #0e4a6b',
        backgroundColor: '#dde6ee',
        display: 'flex',
        alignItems: 'stretch',
        fontFamily: "Calibri, 'Nirmala UI', 'Segoe UI', Arial, sans-serif",
        color: '#1e293b',
        fontSize: '11px',
        lineHeight: 1.3,
      }}
    >
      {/* Left Contact & Address */}
      <div style={{ flex: 1, padding: '6px 10px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div style={{ fontWeight: 700, fontSize: '11.5px', color: '#0f172a', marginBottom: '2px' }}>
          <span>&#9742; {displayPhone}</span>
          <span style={{ marginLeft: '14px' }}>&#9993; atlasdiagnosticscentre@gmail.com</span>
        </div>
        <div style={{ fontWeight: 600, fontSize: '10.5px', color: '#1e293b' }}>
          106, गणेश मार्केट, सर्वे नं. 99/3/2 (गणेश मंदिर के पास), खजराना, इंदौर • 106, Ganesh Market, Khajrana, Indore
        </div>
      </div>

      {/* Sunday Open Navy Badge */}
      <div
        style={{
          backgroundColor: '#1b557a',
          color: '#ffffff',
          fontWeight: 800,
          fontSize: '11px',
          padding: '6px 12px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          letterSpacing: '0.4px',
          flexShrink: 0,
        }}
      >
        <span>SUNDAY</span>
        <span>OPEN</span>
      </div>

      {/* Right Timing & Home Collection */}
      <div
        style={{
          padding: '6px 10px',
          backgroundColor: '#d2dee8',
          borderLeft: '1px solid #94a3b8',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          fontWeight: 700,
          fontSize: '10.5px',
          color: '#0f172a',
          flexShrink: 0,
        }}
      >
        <div>समयः प्रातः 8 बजे से रात्रि 10 बजे तक।</div>
        <div>घर से सेम्पल लेने की सुविधा उपलब्ध है।</div>
      </div>
    </div>
  );
};

export function buildLetterheadTopHtml(): string {
  const resolvedLogoSrc =
    typeof window !== 'undefined' && ATLAS_LOGO_DATA_URI
      ? new URL(ATLAS_LOGO_DATA_URI, window.location.origin).href
      : ATLAS_LOGO_DATA_URI;
  const dotsRowHtml = `<div style="display:flex;gap:3px;">${DOT_COLS.map(() => '<span style="width:3.5px;height:3.5px;border-radius:1px;background:#475569;display:inline-block;"></span>').join('')}</div>`;
  const dotsHtml = `<div style="display:flex;flex-direction:column;gap:3px;margin-top:2px;">${DOT_ROWS.map(() => dotsRowHtml).join('')}</div>`;
  return `
    <div style="width:100%;padding-bottom:6px;margin-bottom:6px;border-bottom:2.5px solid #164e63;font-family:'Times New Roman',Georgia,Times,serif;color:#2c3e55;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
        <img src="${resolvedLogoSrc}" alt="Atlas Diagnostics Centre" style="width:72px;height:72px;object-fit:contain;flex-shrink:0;border-radius:9999px;" />
        <div style="flex:1;display:flex;flex-direction:column;">
          <div style="display:flex;align-items:center;gap:12px;">
            <span style="font-size:50px;font-weight:900;letter-spacing:2px;line-height:0.95;color:#34495e;font-family:'Times New Roman',Georgia,Times,serif;">ATLAS</span>
            <div style="display:flex;flex-direction:column;justify-content:center;">
              <span style="font-size:23px;font-weight:800;line-height:1.05;color:#374151;font-family:Calibri,'Segoe UI',Arial,sans-serif;">Diagnostics</span>
              <div style="display:flex;align-items:center;gap:8px;">
                <span style="font-size:23px;font-weight:800;line-height:1.05;color:#374151;font-family:Calibri,'Segoe UI',Arial,sans-serif;">Centre</span>
                ${dotsHtml}
              </div>
            </div>
          </div>
          <div style="text-align:right;padding-right:8px;margin-top:2px;font-size:15px;font-weight:700;color:#334155;letter-spacing:0.3px;font-family:'Times New Roman',Georgia,Times,serif;">
            Clarity in Every Image... !
          </div>
        </div>
      </div>
    </div>
  `;
}

export function buildLetterheadWatermarkHtml(): string {
  const resolvedLogoSrc =
    typeof window !== 'undefined' && ATLAS_LOGO_DATA_URI
      ? new URL(ATLAS_LOGO_DATA_URI, window.location.origin).href
      : ATLAS_LOGO_DATA_URI;
  return `
    <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:0;">
      <img src="${resolvedLogoSrc}" alt="" style="width:290px;height:290px;object-fit:contain;opacity:0.11;" />
    </div>
  `;
}

export function buildLetterheadBottomHtml(phone?: string, address?: string): string {
  const displayPhone = phone && phone.trim() ? phone : '91112-46208, 91112-46308';
  const displayAddr =
    address && address.trim()
      ? `106, गणेश मार्केट, सर्वे नं. 99/3/2 (गणेश मंदिर के पास), खजराना, इंदौर • ${address.trim()}`
      : '106, गणेश मार्केट, सर्वे नं. 99/3/2 (गणेश मंदिर के पास), खजराना, इंदौर • 106, Ganesh Market, Khajrana, Indore';
  return `
    <div style="width:100%;border-top:2px solid #0e4a6b;background-color:#dde6ee;display:flex;align-items:stretch;font-family:Calibri,'Nirmala UI','Segoe UI',Arial,sans-serif;color:#1e293b;font-size:11px;line-height:1.3;">
      <div style="flex:1;padding:6px 10px;display:flex;flex-direction:column;justify-content:center;">
        <div style="font-weight:700;font-size:11.5px;color:#0f172a;margin-bottom:2px;">
          <span>&#9742; ${displayPhone}</span>
          <span style="margin-left:14px;">&#9993; atlasdiagnosticscentre@gmail.com</span>
        </div>
        <div style="font-weight:600;font-size:10.5px;color:#1e293b;">
          ${displayAddr}
        </div>
      </div>
      <div style="background-color:#1b557a;color:#ffffff;font-weight:800;font-size:11px;padding:6px 12px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;letter-spacing:0.4px;flex-shrink:0;">
        <span>SUNDAY</span>
        <span>OPEN</span>
      </div>
      <div style="padding:6px 10px;background-color:#d2dee8;border-left:1px solid #94a3b8;display:flex;flex-direction:column;justify-content:center;font-weight:700;font-size:10.5px;color:#0f172a;flex-shrink:0;">
        <div>समयः प्रातः 8 बजे से रात्रि 10 बजे तक।</div>
        <div>घर से सेम्पल लेने की सुविधा उपलब्ध है।</div>
      </div>
    </div>
  `;
}
