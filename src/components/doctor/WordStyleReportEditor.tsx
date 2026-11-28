import React, { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import { Extension } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { TextStyleKit } from '@tiptap/extension-text-style';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import Highlight from '@tiptap/extension-highlight';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  ChevronDown,
  Eraser,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Minus,
  Palette,
  Plus,
  Redo2,
  Strikethrough,
  Table as TableIcon,
  Underline as UnderlineIcon,
  Undo2,
} from 'lucide-react';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    customTextAlign: {
      setTextAlign: (alignment: 'left' | 'center' | 'right' | 'justify') => ReturnType;
      unsetTextAlign: () => ReturnType;
    };
  }
}

const TextAlignExtension = Extension.create({
  name: 'customTextAlign',
  addOptions() {
    return {
      types: ['heading', 'paragraph'],
      alignments: ['left', 'center', 'right', 'justify'],
    };
  },
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          textAlign: {
            default: null,
            parseHTML: (element: HTMLElement) => element.style.textAlign || null,
            renderHTML: (attributes: Record<string, any>) => {
              if (!attributes.textAlign) return {};
              return { style: `text-align: ${attributes.textAlign}` };
            },
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      setTextAlign:
        (alignment: 'left' | 'center' | 'right' | 'justify') =>
        ({ commands }) => {
          return this.options.types
            .map((type: string) => commands.updateAttributes(type, { textAlign: alignment }))
            .some(Boolean);
        },
      unsetTextAlign:
        () =>
        ({ commands }) => {
          return this.options.types
            .map((type: string) => commands.resetAttributes(type, 'textAlign'))
            .some(Boolean);
        },
    };
  },
});

const AtlasTable = Table.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      'data-borderless': {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute('data-borderless'),
        renderHTML: (attributes: Record<string, any>) => {
          if (!attributes['data-borderless']) return {};
          return { 'data-borderless': attributes['data-borderless'] };
        },
      },
    };
  },
});

export interface PatientHeaderPreviewInfo {
  patientName: string;
  ageSex: string;
  referredBy: string;
  dateStr: string;
  doctorName?: string;
  doctorQualification?: string;
  doctorRegNo?: string;
}

interface WordStyleReportEditorProps {
  html: string;
  onChange: (newHtml: string) => void;
  documentFontSize: number;
  onDocumentFontSizeChange: (nextSize: number) => void;
  documentLineHeight?: number;
  onDocumentLineHeightChange?: (nextLineHeight: number) => void;
  patientPreview?: PatientHeaderPreviewInfo;
  onInsertQuickTable?: (kind: 'cbc' | 'growth' | 'doppler' | 'custom3x3') => void;
}

const FONT_SIZE_OPTIONS = [
  { px: 10, label: '10px (7.5pt)' },
  { px: 11, label: '11px (8pt)' },
  { px: 12, label: '12px (9pt)' },
  { px: 13, label: '13px (10pt)' },
  { px: 14, label: '14px (10.5pt)' },
  { px: 15, label: '15px (11pt Std)' },
  { px: 16, label: '16px (12pt)' },
  { px: 18, label: '18px (13.5pt)' },
  { px: 20, label: '20px (15pt)' },
  { px: 22, label: '22px (16.5pt)' },
  { px: 24, label: '24px (18pt)' },
];

const FONT_FAMILIES = [
  { label: 'Times New Roman (Std)', value: "'Times New Roman', Georgia, Times, serif" },
  { label: 'Georgia Serif', value: 'Georgia, serif' },
  { label: 'Arial / Sans', value: 'Arial, Helvetica, sans-serif' },
  { label: 'Calibri / Sans', value: 'Calibri, system-ui, sans-serif' },
];

const LINE_HEIGHT_OPTIONS = [
  { value: 1.1, label: '1.10 (Ultra Compact)' },
  { value: 1.2, label: '1.20 (Word Standard)' },
  { value: 1.35, label: '1.35 (Comfortable)' },
  { value: 1.5, label: '1.50 (Wide)' },
];

const TEXT_COLORS = [
  { name: 'Black', value: '#000000' },
  { name: 'Dark Slate', value: '#1e293b' },
  { name: 'Critical Red', value: '#b91c1c' },
  { name: 'Clinical Blue', value: '#1d4ed8' },
  { name: 'Forest Green', value: '#047857' },
];

const HIGHLIGHT_COLORS = [
  { name: 'None', value: '' },
  { name: 'Yellow', value: '#fef08a' },
  { name: 'Sky', value: '#bae6fd' },
  { name: 'Rose', value: '#fecdd3' },
  { name: 'Mint', value: '#bbf7d0' },
];

export const WordStyleReportEditor: React.FC<WordStyleReportEditorProps> = ({
  html,
  onChange,
  documentFontSize,
  onDocumentFontSizeChange,
  documentLineHeight = 1.2,
  onDocumentLineHeightChange,
  patientPreview,
}) => {
  const isInternalUpdate = useRef(false);
  const [selectionEmpty, setSelectionEmpty] = useState(true);
  const [selectionFontSizePx, setSelectionFontSizePx] = useState<number | null>(null);
  const [showTableMenu, setShowTableMenu] = useState(false);
  const [showColorMenu, setShowColorMenu] = useState(false);
  const [showHighlightMenu, setShowHighlightMenu] = useState(false);
  const [, forceToolbarRender] = useState(0);

  const tableMenuRef = useRef<HTMLDivElement | null>(null);
  const colorMenuRef = useRef<HTMLDivElement | null>(null);
  const highlightMenuRef = useRef<HTMLDivElement | null>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4] },
      }),
      TextStyleKit.configure({
        lineHeight: { types: ['textStyle', 'paragraph', 'heading'] },
      }),
      Highlight.configure({ multicolor: true }),
      AtlasTable.configure({
        resizable: true,
        HTMLAttributes: {
          class: 'atlas-report-table',
        },
      }),
      TableRow,
      TableHeader,
      TableCell,
      TextAlignExtension,
    ],
    content: html || '<p></p>',
    editorProps: {
      attributes: {
        class:
          'atlas-prosemirror-sheet focus:outline-none min-h-[780px] text-black selection:bg-blue-200 selection:text-black',
        spellcheck: 'true',
      },
    },
    onUpdate: ({ editor: ed }) => {
      isInternalUpdate.current = true;
      onChange(ed.getHTML());
      queueMicrotask(() => {
        isInternalUpdate.current = false;
      });
    },
    onSelectionUpdate: ({ editor: ed }) => {
      setSelectionEmpty(ed.state.selection.empty);
      const fs = ed.getAttributes('textStyle')?.fontSize as string | undefined;
      if (fs && typeof fs === 'string') {
        const parsed = parseInt(fs.replace(/[^0-9.]/g, ''), 10);
        setSelectionFontSizePx(!Number.isNaN(parsed) ? parsed : null);
      } else {
        setSelectionFontSizePx(null);
      }
      forceToolbarRender((n) => (n + 1) % 10000);
    },
    onTransaction: () => {
      forceToolbarRender((n) => (n + 1) % 10000);
    },
  });

  // Sync external template/order switches cleanly without losing user cursor during typing
  useEffect(() => {
    if (!editor || isInternalUpdate.current) return;
    const current = editor.getHTML();
    if ((html || '') !== current) {
      editor.commands.setContent(html || '<p></p>', { emitUpdate: false });
    }
  }, [html, editor]);

  // Close open dropdown menus when clicking outside
  useEffect(() => {
    const onDocMouseDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (tableMenuRef.current && !tableMenuRef.current.contains(t)) setShowTableMenu(false);
      if (colorMenuRef.current && !colorMenuRef.current.contains(t)) setShowColorMenu(false);
      if (highlightMenuRef.current && !highlightMenuRef.current.contains(t)) setShowHighlightMenu(false);
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, []);

  const activeEffectiveFontSize =
    !selectionEmpty && selectionFontSizePx ? selectionFontSizePx : documentFontSize;

  const applyFontSize = (nextPx: number) => {
    const clamped = Math.max(10, Math.min(28, Math.round(nextPx)));
    if (!editor || editor.state.selection.empty) {
      // No text highlighted -> adjust whole-report font size AND clear conflicting overrides if user clicks base scaling?
      // Adjusting documentFontSize cleanly scales all non-fixed text down to 10px or up to 28px.
      onDocumentFontSizeChange(clamped);
      return;
    }
    editor.chain().focus().setFontSize(`${clamped}px`).run();
    setSelectionFontSizePx(clamped);
  };

  const resetAllInlineFontSizes = () => {
    if (!editor) return;
    // Strip explicit fontSize marks across whole document so global documentFontSize controls everything uniformly
    const raw = editor.getHTML();
    const cleaned = raw.replace(/font-size\s*:\s*[^;"']+;?/gi, '');
    editor.commands.setContent(cleaned, { emitUpdate: true });
    onChange(editor.getHTML());
    setSelectionFontSizePx(null);
  };

  const insertPresetTable = (preset: 'growth' | 'doppler' | 'cbc' | 'custom3x3') => {
    if (!editor) return;
    setShowTableMenu(false);
    if (preset === 'cbc') {
      editor
        .chain()
        .focus()
        .insertContent(
          '<table><tbody><tr><th><p>Investigation Parameter</p></th><th><p>Observed Value</p></th><th><p>Unit</p></th><th><p>Biological Ref. Interval</p></th></tr><tr><td><p>Parameter 1</p></td><td><p><strong>--</strong></p></td><td><p>--</p></td><td><p>--</p></td></tr><tr><td><p>Parameter 2</p></td><td><p><strong>--</strong></p></td><td><p>--</p></td><td><p>--</p></td></tr></tbody></table><p></p>'
        )
        .run();
      return;
    }
    if (preset === 'growth') {
      editor
        .chain()
        .focus()
        .insertContent(
          '<table><tbody><tr><th><p>Parameter</p></th><th><p>Measurement</p></th><th><p>Weeks</p></th><th><p>Days</p></th></tr><tr><td><p>BPD</p></td><td><p>cm</p></td><td><p>wks</p></td><td><p>days</p></td></tr><tr><td><p>HC</p></td><td><p>cm</p></td><td><p>wks</p></td><td><p>days</p></td></tr><tr><td><p>AC</p></td><td><p>cm</p></td><td><p>wks</p></td><td><p>days</p></td></tr><tr><td><p>FL</p></td><td><p>cm</p></td><td><p>wks</p></td><td><p>days</p></td></tr></tbody></table><p></p>'
        )
        .run();
      return;
    }
    if (preset === 'doppler') {
      editor
        .chain()
        .focus()
        .insertContent(
          '<table><tbody><tr><th><p>Vessel</p></th><th><p>PI</p></th><th><p>RI</p></th><th><p>Inference</p></th></tr><tr><td><p>Umbilical Artery</p></td><td><p></p></td><td><p></p></td><td><p>Normal</p></td></tr><tr><td><p>Middle Cerebral Artery</p></td><td><p></p></td><td><p></p></td><td><p>Normal</p></td></tr></tbody></table><p></p>'
        )
        .run();
      return;
    }
    editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
  };

  if (!editor) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-100 text-slate-500 text-sm p-8">
        Initializing Word-style clinical editor...
      </div>
    );
  }

  const currentHeadingVal = editor.isActive('heading', { level: 3 })
    ? 'h3'
    : editor.isActive('heading', { level: 4 })
      ? 'h4'
      : 'p';

  const currentFontFamily =
    (editor.getAttributes('textStyle')?.fontFamily as string | undefined) ||
    "'Times New Roman', Georgia, Times, serif";

  const isInTable = editor.isActive('table');
  const wordCount = editor.getText().trim() ? editor.getText().trim().split(/\s+/).length : 0;

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-slate-200/75 select-none">
      {/* Microsoft Word / Google Docs Style Ribbon Toolbar */}
      <div className="bg-white border-b border-slate-300 px-3 py-1.5 flex items-center gap-1 flex-wrap shrink-0 shadow-[0_1px_2px_rgba(0,0,0,0.04)] z-20">
        {/* Undo / Redo */}
        <div className="flex items-center gap-0.5 pr-1.5 border-r border-slate-200">
          <button
            type="button"
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            title="Undo (Ctrl+Z)"
            className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-35 text-slate-700"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
            title="Redo (Ctrl+Y)"
            className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-35 text-slate-700"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>

        {/* Paragraph / Title Style */}
        <div className="flex items-center gap-1 pr-1.5 border-r border-slate-200">
          <select
            value={currentHeadingVal}
            onChange={(e) => {
              const v = e.target.value;
              if (v === 'h3') {
                editor.chain().focus().setHeading({ level: 3 }).setTextAlign('center').run();
              } else if (v === 'h4') {
                editor.chain().focus().setHeading({ level: 4 }).run();
              } else {
                editor.chain().focus().setParagraph().run();
              }
            }}
            title="Text Style"
            className="h-7 px-2 text-xs font-medium bg-slate-50 border border-slate-300 rounded text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
          >
            <option value="p">Normal Text</option>
            <option value="h3">Report Title (Centered)</option>
            <option value="h4">Section Subheading</option>
          </select>

          {/* Font Family */}
          <select
            value={currentFontFamily}
            onChange={(e) => editor.chain().focus().setFontFamily(e.target.value).run()}
            title="Font Family"
            className="h-7 px-2 text-xs font-medium bg-slate-50 border border-slate-300 rounded text-slate-800 max-w-[155px] focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
          >
            {FONT_FAMILIES.map((f) => (
              <option key={f.label} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </div>

        {/* Font Size Control (Decreases down to 10px cleanly; works on both Selection and Whole Report) */}
        <div
          className="flex items-center bg-slate-50 border border-slate-300 rounded overflow-hidden mr-1"
          title={
            selectionEmpty
              ? 'Whole-Report Font Size (select specific words to resize only selection)'
              : 'Selected Text Font Size'
          }
        >
          <button
            type="button"
            onClick={() => applyFontSize(activeEffectiveFontSize - 1)}
            disabled={activeEffectiveFontSize <= 10}
            className="px-1.5 py-1 hover:bg-slate-200 disabled:opacity-35 text-slate-700 border-r border-slate-200"
            title="Decrease Font Size (A-)"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <select
            value={activeEffectiveFontSize}
            onChange={(e) => applyFontSize(Number(e.target.value))}
            aria-label="Font Size"
            className="h-7 px-1.5 text-xs font-semibold bg-white text-slate-800 focus:outline-none cursor-pointer"
          >
            {FONT_SIZE_OPTIONS.map((opt) => (
              <option key={opt.px} value={opt.px}>
                {opt.label}
              </option>
            ))}
            {!FONT_SIZE_OPTIONS.some((o) => o.px === activeEffectiveFontSize) && (
              <option value={activeEffectiveFontSize}>{activeEffectiveFontSize}px</option>
            )}
          </select>
          <button
            type="button"
            onClick={() => applyFontSize(activeEffectiveFontSize + 1)}
            disabled={activeEffectiveFontSize >= 28}
            className="px-1.5 py-1 hover:bg-slate-200 disabled:opacity-35 text-slate-700 border-l border-slate-200"
            title="Increase Font Size (A+)"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Always-accessible Whole-Doc Font Size Quick Reset when selection is modified */}
        {!selectionEmpty && selectionFontSizePx !== null && (
          <button
            type="button"
            onClick={() => editor.chain().focus().unsetFontSize().run()}
            className="px-1.5 py-1 text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 rounded hover:bg-amber-100 mr-1"
            title="Reset selected text back to document font size"
          >
            Reset Size
          </button>
        )}

        {/* Bold / Italic / Underline / Strike */}
        <div className="flex items-center gap-0.5 pr-1.5 border-r border-slate-200">
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBold().run()}
            title="Bold (Ctrl+B)"
            className={`p-1.5 rounded ${editor.isActive('bold') ? 'bg-blue-100 text-blue-800' : 'hover:bg-slate-100 text-slate-700'}`}
          >
            <Bold className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleItalic().run()}
            title="Italic (Ctrl+I)"
            className={`p-1.5 rounded ${editor.isActive('italic') ? 'bg-blue-100 text-blue-800' : 'hover:bg-slate-100 text-slate-700'}`}
          >
            <Italic className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            title="Underline (Ctrl+U)"
            className={`p-1.5 rounded ${editor.isActive('underline') ? 'bg-blue-100 text-blue-800' : 'hover:bg-slate-100 text-slate-700'}`}
          >
            <UnderlineIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleStrike().run()}
            title="Strikethrough"
            className={`p-1.5 rounded ${editor.isActive('strike') ? 'bg-blue-100 text-blue-800' : 'hover:bg-slate-100 text-slate-700'}`}
          >
            <Strikethrough className="w-4 h-4" />
          </button>

          {/* Text Color Dropdown */}
          <div className="relative" ref={colorMenuRef}>
            <button
              type="button"
              onClick={() => {
                setShowColorMenu((s) => !s);
                setShowHighlightMenu(false);
                setShowTableMenu(false);
              }}
              title="Text Color"
              className="p-1.5 rounded hover:bg-slate-100 text-slate-700 flex items-center gap-0.5"
            >
              <Palette className="w-4 h-4" />
            </button>
            {showColorMenu && (
              <div className="absolute left-0 top-full mt-1 bg-white border border-slate-300 rounded-md shadow-lg p-1.5 z-30 flex items-center gap-1.5">
                {TEXT_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    title={c.name}
                    onClick={() => {
                      editor.chain().focus().setColor(c.value).run();
                      setShowColorMenu(false);
                    }}
                    className="w-5 h-5 rounded border border-slate-300 hover:scale-110 transition-transform"
                    style={{ backgroundColor: c.value }}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Highlight Color Dropdown */}
          <div className="relative" ref={highlightMenuRef}>
            <button
              type="button"
              onClick={() => {
                setShowHighlightMenu((s) => !s);
                setShowColorMenu(false);
                setShowTableMenu(false);
              }}
              title="Highlight Text"
              className={`p-1.5 rounded flex items-center gap-0.5 ${editor.isActive('highlight') ? 'bg-amber-100 text-amber-800' : 'hover:bg-slate-100 text-slate-700'}`}
            >
              <Highlighter className="w-4 h-4" />
            </button>
            {showHighlightMenu && (
              <div className="absolute left-0 top-full mt-1 bg-white border border-slate-300 rounded-md shadow-lg p-1.5 z-30 flex items-center gap-1.5">
                {HIGHLIGHT_COLORS.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    title={c.name}
                    onClick={() => {
                      if (!c.value) {
                        editor.chain().focus().unsetHighlight().run();
                      } else {
                        editor.chain().focus().setHighlight({ color: c.value }).run();
                      }
                      setShowHighlightMenu(false);
                    }}
                    className="w-5 h-5 rounded border border-slate-300 text-[9px] font-bold flex items-center justify-center hover:scale-110 transition-transform"
                    style={{ backgroundColor: c.value || '#ffffff' }}
                  >
                    {!c.value ? '×' : ''}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Text Alignment */}
        <div className="flex items-center gap-0.5 pr-1.5 border-r border-slate-200">
          <button
            type="button"
            onClick={() => editor.chain().focus().setTextAlign('left').run()}
            title="Align Left"
            className={`p-1.5 rounded ${editor.isActive({ textAlign: 'left' }) ? 'bg-blue-100 text-blue-800' : 'hover:bg-slate-100 text-slate-700'}`}
          >
            <AlignLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().setTextAlign('center').run()}
            title="Center Align"
            className={`p-1.5 rounded ${editor.isActive({ textAlign: 'center' }) ? 'bg-blue-100 text-blue-800' : 'hover:bg-slate-100 text-slate-700'}`}
          >
            <AlignCenter className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().setTextAlign('right').run()}
            title="Align Right"
            className={`p-1.5 rounded ${editor.isActive({ textAlign: 'right' }) ? 'bg-blue-100 text-blue-800' : 'hover:bg-slate-100 text-slate-700'}`}
          >
            <AlignRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().setTextAlign('justify').run()}
            title="Justify"
            className={`p-1.5 rounded ${editor.isActive({ textAlign: 'justify' }) ? 'bg-blue-100 text-blue-800' : 'hover:bg-slate-100 text-slate-700'}`}
          >
            <AlignJustify className="w-4 h-4" />
          </button>
        </div>

        {/* Lists & Line Spacing */}
        <div className="flex items-center gap-1 pr-1.5 border-r border-slate-200">
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            title="Bulleted List"
            className={`p-1.5 rounded ${editor.isActive('bulletList') ? 'bg-blue-100 text-blue-800' : 'hover:bg-slate-100 text-slate-700'}`}
          >
            <List className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            title="Numbered List"
            className={`p-1.5 rounded ${editor.isActive('orderedList') ? 'bg-blue-100 text-blue-800' : 'hover:bg-slate-100 text-slate-700'}`}
          >
            <ListOrdered className="w-4 h-4" />
          </button>

          {onDocumentLineHeightChange && (
            <select
              value={documentLineHeight}
              onChange={(e) => onDocumentLineHeightChange(Number(e.target.value))}
              title="Line Spacing"
              className="h-7 px-1.5 text-xs font-medium bg-slate-50 border border-slate-300 rounded text-slate-800 focus:outline-none cursor-pointer"
            >
              {LINE_HEIGHT_OPTIONS.map((lh) => (
                <option key={lh.value} value={lh.value}>
                  Spacing: {lh.label}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Insert & Manage Tables (Word/Docs style) */}
        <div className="relative flex items-center gap-1" ref={tableMenuRef}>
          <button
            type="button"
            onClick={() => {
              setShowTableMenu((s) => !s);
              setShowColorMenu(false);
              setShowHighlightMenu(false);
            }}
            className={`h-7 px-2 text-xs font-semibold rounded border flex items-center gap-1 ${
              isInTable
                ? 'bg-blue-50 border-blue-300 text-blue-800'
                : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
            }`}
            title="Insert or Modify Table"
          >
            <TableIcon className="w-3.5 h-3.5" />
            Table
            <ChevronDown className="w-3 h-3" />
          </button>

          {showTableMenu && (
            <div className="absolute left-0 top-full mt-1 w-56 bg-white border border-slate-300 rounded-lg shadow-xl py-1 z-30 text-xs text-slate-700">
              <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Insert Table
              </div>
              <button
                type="button"
                onClick={() => insertPresetTable('custom3x3')}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100"
              >
                + Standard 3×3 Table
              </button>
              <button
                type="button"
                onClick={() => insertPresetTable('growth')}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100"
              >
                + Obstetric Growth (BPD/HC/AC/FL)
              </button>
              <button
                type="button"
                onClick={() => insertPresetTable('doppler')}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100"
              >
                + Obstetric Doppler (PI / RI)
              </button>
              <button
                type="button"
                onClick={() => insertPresetTable('cbc')}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100"
              >
                + Pathology Lab Parameter Table
              </button>
              <div className="my-1 border-t border-slate-200" />
              <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Edit Active Table
              </div>
              <button
                type="button"
                disabled={!isInTable}
                onClick={() => {
                  editor.chain().focus().addRowAfter().run();
                  setShowTableMenu(false);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100 disabled:opacity-40"
              >
                + Add Row Below
              </button>
              <button
                type="button"
                disabled={!isInTable}
                onClick={() => {
                  editor.chain().focus().deleteRow().run();
                  setShowTableMenu(false);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100 disabled:opacity-40"
              >
                - Delete Current Row
              </button>
              <button
                type="button"
                disabled={!isInTable}
                onClick={() => {
                  editor.chain().focus().addColumnAfter().run();
                  setShowTableMenu(false);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100 disabled:opacity-40"
              >
                + Add Column After
              </button>
              <button
                type="button"
                disabled={!isInTable}
                onClick={() => {
                  editor.chain().focus().deleteColumn().run();
                  setShowTableMenu(false);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100 disabled:opacity-40"
              >
                - Delete Current Column
              </button>
              <button
                type="button"
                disabled={!isInTable}
                onClick={() => {
                  editor.chain().focus().deleteTable().run();
                  setShowTableMenu(false);
                }}
                className="w-full text-left px-3 py-1.5 text-red-600 hover:bg-red-50 disabled:opacity-40"
              >
                Delete Entire Table
              </button>
            </div>
          )}

          {/* Clear Formatting */}
          <button
            type="button"
            onClick={() => editor.chain().focus().unsetAllMarks().unsetTextAlign().run()}
            title="Clear Text Formatting on Selection"
            className="p-1.5 rounded hover:bg-slate-100 text-slate-600"
          >
            <Eraser className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={resetAllInlineFontSizes}
            title="Normalize All Text to Uniform Base Font Size"
            className="h-7 px-2 text-[11px] font-medium bg-slate-50 border border-slate-300 rounded hover:bg-slate-100 text-slate-700"
          >
            Uniform Size
          </button>
        </div>
      </div>

      {/* Centered A4 Page Canvas (Microsoft Word / Google Docs Layout) */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-5 select-text">
        <div
          className="mx-auto w-full max-w-[794px] bg-white shadow-[0_2px_12px_rgba(15,23,42,0.14)] border border-slate-300 px-8 sm:px-11 py-5 flex flex-col"
          style={{
            fontFamily: "'Times New Roman', Georgia, Times, serif",
            fontSize: `${documentFontSize}px`,
            lineHeight: documentLineHeight,
          }}
        >
          {/* Live Print Stationery Patient Strip Preview (Non-Editable Guide) */}
          {patientPreview && (
            <div
              className="mb-3 select-none pointer-events-none"
              style={{ fontFamily: "'Times New Roman', Georgia, Times, serif", fontSize: '13.5px' }}
            >
              <div className="border-t border-b border-black py-1.5 px-1 text-black">
                <div className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-0.5 leading-tight">
                  <div className="truncate">
                    <span className="font-semibold">Patient&apos;s Name :-</span>{' '}
                    <span className="uppercase">{patientPreview.patientName}</span>
                  </div>
                  <div className="whitespace-nowrap">
                    <span className="font-semibold">Age/Sex :-</span>{' '}
                    <span>{patientPreview.ageSex}</span>
                  </div>
                  <div className="truncate">
                    <span className="font-semibold">Consultant By :-</span>{' '}
                    <span className="uppercase">{patientPreview.referredBy}</span>
                  </div>
                  <div className="whitespace-nowrap">
                    <span className="font-semibold">Date :-</span>{' '}
                    <span>{patientPreview.dateStr}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Main Editable Clinical Document Surface */}
          <div
            className="atlas-doc-page-body flex-1"
            style={
              {
                '--atlas-doc-font-size': `${documentFontSize}px`,
                '--atlas-doc-line-height': `${documentLineHeight}`,
              } as React.CSSProperties
            }
          >
            <EditorContent editor={editor} />
          </div>

          {/* Authorizing Doctor Footer Preview (Shows where Dr. Seal lands on Page 1) */}
          {patientPreview?.doctorName && (
            <div
              className="mt-4 pt-2 flex justify-end select-none pointer-events-none"
              style={{ fontFamily: "'Times New Roman', Georgia, Times, serif" }}
            >
              <div className="text-center leading-tight text-black text-[13px] min-w-[175px]">
                <div className="font-bold">{patientPreview.doctorName}</div>
                {patientPreview.doctorQualification && (
                  <div className="text-[12px]">{patientPreview.doctorQualification}</div>
                )}
                {patientPreview.doctorRegNo && (
                  <div className="text-[11.5px]">{patientPreview.doctorRegNo}</div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Status Bar */}
      <div className="bg-white border-t border-slate-200 px-3 py-1 flex items-center justify-between text-[11px] text-slate-500 shrink-0">
        <div className="flex items-center gap-3">
          <span>
            Mode:{' '}
            <strong className="text-slate-700">
              {selectionEmpty
                ? `Whole Report (${documentFontSize}px / ${Math.round(documentFontSize * 0.75 * 10) / 10}pt)`
                : `Text Selection (${activeEffectiveFontSize}px)`}
            </strong>
          </span>
          <span>•</span>
          <span>Words: {wordCount}</span>
        </div>
        <span className="hidden sm:inline text-slate-400">
          Ctrl+B Bold • Ctrl+I Italic • Ctrl+U Underline • Ctrl+Z Undo
        </span>
      </div>
    </div>
  );
};
