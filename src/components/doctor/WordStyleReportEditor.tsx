import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { EditorContent, Mark, mergeAttributes, useEditor } from '@tiptap/react';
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
  CaseSensitive,
  Check,
  ChevronDown,
  Eraser,
  FileText,
  Highlighter,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Keyboard,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Minus,
  Palette,
  Plus,
  Printer,
  Redo2,
  Save,
  Search,
  SeparatorHorizontal,
  Strikethrough,
  Subscript as SubscriptIcon,
  Superscript as SuperscriptIcon,
  Table as TableIcon,
  Underline as UnderlineIcon,
  Undo2,
  X,
} from 'lucide-react';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    customTextAlign: {
      setTextAlign: (alignment: 'left' | 'center' | 'right' | 'justify') => ReturnType;
      unsetTextAlign: () => ReturnType;
    };
    paragraphIndent: {
      increaseIndent: () => ReturnType;
      decreaseIndent: () => ReturnType;
    };
    customSubscript: {
      toggleSubscript: () => ReturnType;
    };
    customSuperscript: {
      toggleSuperscript: () => ReturnType;
    };
  }
}

const TextAlignAndIndentExtension = Extension.create({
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
            renderHTML: (attributes: Record<string, unknown>) => {
              if (!attributes.textAlign) return {};
              return { style: `text-align: ${attributes.textAlign};` };
            },
          },
          indent: {
            default: 0,
            parseHTML: (element: HTMLElement) => {
              const ml = element.style.marginLeft;
              if (!ml) return 0;
              const px = parseInt(ml, 10);
              return Number.isFinite(px) && px > 0 ? Math.min(6, Math.round(px / 24)) : 0;
            },
            renderHTML: (attributes: Record<string, unknown>) => {
              const level = Number(attributes.indent || 0);
              if (!level) return {};
              return { style: `margin-left: ${level * 24}px;` };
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
      increaseIndent:
        () =>
        ({ editor, commands }) => {
          const current = Number(
            editor.getAttributes('paragraph')?.indent || editor.getAttributes('heading')?.indent || 0
          );
          const next = Math.min(6, current + 1);
          return this.options.types
            .map((type: string) => commands.updateAttributes(type, { indent: next }))
            .some(Boolean);
        },
      decreaseIndent:
        () =>
        ({ editor, commands }) => {
          const current = Number(
            editor.getAttributes('paragraph')?.indent || editor.getAttributes('heading')?.indent || 0
          );
          const next = Math.max(0, current - 1);
          return this.options.types
            .map((type: string) => commands.updateAttributes(type, { indent: next }))
            .some(Boolean);
        },
    };
  },
});

const SubscriptMark = Mark.create({
  name: 'customSubscript',
  excludes: 'customSuperscript',
  parseHTML() {
    return [{ tag: 'sub' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['sub', mergeAttributes(HTMLAttributes), 0];
  },
  addCommands() {
    return {
      toggleSubscript:
        () =>
        ({ commands }) =>
          commands.toggleMark(this.name),
    };
  },
});

const SuperscriptMark = Mark.create({
  name: 'customSuperscript',
  excludes: 'customSubscript',
  parseHTML() {
    return [{ tag: 'sup' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['sup', mergeAttributes(HTMLAttributes), 0];
  },
  addCommands() {
    return {
      toggleSuperscript:
        () =>
        ({ commands }) =>
          commands.toggleMark(this.name),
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
        renderHTML: (attributes: Record<string, unknown>) => {
          if (!attributes['data-borderless']) return {};
          return { 'data-borderless': String(attributes['data-borderless']) };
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
  documentTitle?: string;
  readOnly?: boolean;
  onSaveDraft?: () => void;
  onOpenPrintPreview?: () => void;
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
  { label: 'Times New Roman', value: "'Times New Roman', Georgia, Times, serif" },
  { label: 'Georgia', value: 'Georgia, serif' },
  { label: 'Arial', value: 'Arial, Helvetica, sans-serif' },
  { label: 'Calibri', value: 'Calibri, system-ui, sans-serif' },
];

const LINE_HEIGHT_OPTIONS = [
  { value: 1.1, label: '1.10 Tight' },
  { value: 1.2, label: '1.20 Word Std' },
  { value: 1.35, label: '1.35 Normal' },
  { value: 1.5, label: '1.50 Relaxed' },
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

const ZOOM_OPTIONS = [
  { value: 0.75, label: '75%' },
  { value: 0.9, label: '90%' },
  { value: 1, label: '100%' },
  { value: 1.15, label: '115%' },
];

// A4 dimensions at CSS 96 DPI (1mm = 3.7795275591px)
const MM_TO_PX = 3.7795275591;
const A4_WIDTH_PX = Math.round(210 * MM_TO_PX); // 794px

const WORD_SHORTCUTS_LIST: Array<[string, string]> = [
  ['Ctrl + B', 'Bold'],
  ['Ctrl + I', 'Italic'],
  ['Ctrl + U', 'Underline'],
  ['Ctrl + L / E / R / J', 'Align Left / Center / Right / Justify'],
  ['Ctrl + Z / Ctrl + Y', 'Undo / Redo'],
  ['Ctrl + Shift + > / <', 'Increase / Decrease Font Size'],
  ['Ctrl + ] / Ctrl + [', 'Increase / Decrease Font Size'],
  ['Ctrl + M / Shift + Ctrl + M', 'Increase / Decrease Indent'],
  ['Tab / Shift + Tab', 'Insert Tab Stop / Move Table Cells'],
  ['Shift + F3', 'Cycle Case (UPPER / lower / Title Case)'],
  ['Ctrl + Shift + L (or 8)', 'Bulleted List'],
  ['Ctrl + Shift + 7', 'Numbered List'],
  ['Ctrl + = / Ctrl + Shift + =', 'Subscript / Superscript'],
  ['Ctrl + Space (or Ctrl + \\)', 'Clear Text Formatting'],
  ['Ctrl + Enter', 'Insert Page / Section Break'],
  ['Ctrl + F / Ctrl + H', 'Find & Replace in Report'],
  ['Ctrl + S', 'Save Report Draft'],
  ['Ctrl + P', 'Open A4 Print Preview'],
];

export const WordStyleReportEditor: React.FC<WordStyleReportEditorProps> = ({
  html,
  onChange,
  documentFontSize,
  onDocumentFontSizeChange,
  documentLineHeight = 1.2,
  onDocumentLineHeightChange,
  patientPreview,
  documentTitle,
  readOnly = false,
  onSaveDraft,
  onOpenPrintPreview,
}) => {
  const isInternalUpdate = useRef(false);
  const [selectionEmpty, setSelectionEmpty] = useState(true);
  const [selectionFontSizePx, setSelectionFontSizePx] = useState<number | null>(null);
  const [showTableMenu, setShowTableMenu] = useState(false);
  const [showColorMenu, setShowColorMenu] = useState(false);
  const [showHighlightMenu, setShowHighlightMenu] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [showFindBar, setShowFindBar] = useState(false);
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [matchCase, setMatchCase] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [zoomScale, setZoomScale] = useState<number>(0.9);
  const [caseModeIdx, setCaseModeIdx] = useState<number>(0);
  const [autoFitToast, setAutoFitToast] = useState<string | null>(null);
  const [, forceToolbarRender] = useState(0);

  // Measure real A4 sheet pagination in real time
  const pageMeasureRef = useRef<HTMLDivElement | null>(null);
  const findInputRef = useRef<HTMLInputElement | null>(null);
  const [measuredContentPx, setMeasuredContentPx] = useState<number>(400);

  // Mirror latest callbacks & values in refs cleanly outside render for keyboard shortcuts
  const fontSizeRef = useRef(documentFontSize);
  const onDocFontSizeChangeRef = useRef(onDocumentFontSizeChange);
  const onSaveDraftRef = useRef(onSaveDraft);
  const onOpenPrintPreviewRef = useRef(onOpenPrintPreview);
  const caseModeRef = useRef(caseModeIdx);

  useEffect(() => {
    fontSizeRef.current = documentFontSize;
    onDocFontSizeChangeRef.current = onDocumentFontSizeChange;
    onSaveDraftRef.current = onSaveDraft;
    onOpenPrintPreviewRef.current = onOpenPrintPreview;
    caseModeRef.current = caseModeIdx;
  }, [documentFontSize, onDocumentFontSizeChange, onSaveDraft, onOpenPrintPreview, caseModeIdx]);

  // Read printer paper margins from localStorage so editor page count matches Print Preview 1:1
  const printMode =
    (typeof window !== 'undefined' && localStorage.getItem('atlas_report_print_mode')) || 'LETTERHEAD';
  const topMarginMm = Number(
    (typeof window !== 'undefined' && localStorage.getItem('atlas_letterhead_top_margin')) || 48
  );
  const safeTopMm = !Number.isNaN(topMarginMm) && topMarginMm >= 20 && topMarginMm <= 80 ? topMarginMm : 48;
  const bottomMarginMm = printMode === 'LETTERHEAD' ? 18 : 12;
  const effectiveTopMm = printMode === 'LETTERHEAD' ? safeTopMm : 12;
  const printablePageHeightPx = Math.round((297 - effectiveTopMm - bottomMarginMm) * MM_TO_PX);

  const tableMenuRef = useRef<HTMLDivElement | null>(null);
  const colorMenuRef = useRef<HTMLDivElement | null>(null);
  const highlightMenuRef = useRef<HTMLDivElement | null>(null);

  const cycleSelectionCase = useCallback((ed: NonNullable<ReturnType<typeof useEditor>>) => {
    const { from, to, empty } = ed.state.selection;
    if (empty) return false;
    const mode = caseModeRef.current % 3;
    const replacements: Array<{ start: number; end: number; text: string }> = [];

    ed.state.doc.nodesBetween(from, to, (node, pos) => {
      if (!node.isText || !node.text) return;
      const start = Math.max(from, pos);
      const end = Math.min(to, pos + node.nodeSize);
      const slice = node.text.slice(start - pos, end - pos);
      if (!slice) return;
      const transformed =
        mode === 0
          ? slice.toUpperCase()
          : mode === 1
          ? slice.toLowerCase()
          : slice.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
      replacements.push({ start, end, text: transformed });
    });

    if (replacements.length === 0) return false;
    const tr = ed.state.tr;
    for (let i = replacements.length - 1; i >= 0; i--) {
      const r = replacements[i];
      tr.insertText(r.text, r.start, r.end);
    }
    setCaseModeIdx((prev) => (prev + 1) % 3);
    ed.view.dispatch(tr);
    return true;
  }, []);

  const stepFontSizeFromShortcut = useCallback(
    (ed: NonNullable<ReturnType<typeof useEditor>>, delta: number) => {
      if (ed.state.selection.empty) {
        const next = Math.max(10, Math.min(28, fontSizeRef.current + delta));
        onDocFontSizeChangeRef.current(next);
        return;
      }
      const fs = ed.getAttributes('textStyle')?.fontSize as string | undefined;
      const curr = fs ? parseInt(fs.replace(/[^0-9.]/g, ''), 10) : fontSizeRef.current;
      const base = !Number.isNaN(curr) ? curr : fontSizeRef.current;
      const next = Math.max(10, Math.min(28, base + delta));
      ed.chain().focus().setFontSize(`${next}px`).run();
      setSelectionFontSizePx(next);
    },
    []
  );

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4] },
        horizontalRule: {
          HTMLAttributes: {
            'data-page-break': 'true',
            class: 'atlas-page-break',
          },
        },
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
      TextAlignAndIndentExtension,
      SubscriptMark,
      SuperscriptMark,
    ],
    content: html || '<p></p>',
    editorProps: {
      attributes: {
        class:
          'atlas-prosemirror-sheet focus:outline-none text-black selection:bg-blue-200 selection:text-black',
        spellcheck: 'true',
      },
      handleKeyDown: (_view, event) => {
        const ed = editorRef.current;
        if (!ed) return false;

        const ctrlOrCmd = event.ctrlKey || event.metaKey;
        const key = event.key.toLowerCase();

        // Shift+F3 -> MS Word Cycle Case
        if (event.shiftKey && !ctrlOrCmd && !event.altKey && event.key === 'F3') {
          event.preventDefault();
          cycleSelectionCase(ed);
          return true;
        }

        // Tab outside tables & lists -> insert crisp 4-space tab stop (Shift+Tab decreases indent)
        if (event.key === 'Tab' && !ctrlOrCmd && !event.altKey) {
          if (!ed.isActive('table') && !ed.isActive('bulletList') && !ed.isActive('orderedList')) {
            event.preventDefault();
            if (event.shiftKey) {
              ed.chain().focus().decreaseIndent().run();
            } else {
              ed.chain().focus().insertContent('\u00A0\u00A0\u00A0\u00A0').run();
            }
            return true;
          }
          return false;
        }

        if (!ctrlOrCmd) return false;

        // Ctrl+S -> Save Draft
        if (key === 's' && !event.shiftKey && !event.altKey) {
          event.preventDefault();
          onSaveDraftRef.current?.();
          return true;
        }
        // Ctrl+P -> Print Preview
        if (key === 'p' && !event.shiftKey && !event.altKey) {
          event.preventDefault();
          onOpenPrintPreviewRef.current?.();
          return true;
        }
        // Ctrl+F / Ctrl+H -> Find & Replace
        if ((key === 'f' || key === 'h') && !event.altKey) {
          event.preventDefault();
          setShowFindBar(true);
          setTimeout(() => findInputRef.current?.focus(), 40);
          return true;
        }
        // Ctrl+U -> Underline (prevent browser view-source!)
        if (key === 'u' && !event.shiftKey && !event.altKey) {
          event.preventDefault();
          ed.chain().focus().toggleUnderline().run();
          return true;
        }
        // Ctrl+L -> Align Left (or Ctrl+Shift+L -> Bullet List like MS Word)
        if (key === 'l' && !event.altKey) {
          event.preventDefault();
          if (event.shiftKey) {
            ed.chain().focus().toggleBulletList().run();
          } else {
            ed.chain().focus().setTextAlign('left').run();
          }
          return true;
        }
        // Ctrl+E -> Align Center
        if (key === 'e' && !event.shiftKey && !event.altKey) {
          event.preventDefault();
          ed.chain().focus().setTextAlign('center').run();
          return true;
        }
        // Ctrl+R -> Align Right (CRITICAL: prevents accidental browser page reload!)
        if (key === 'r' && !event.shiftKey && !event.altKey) {
          event.preventDefault();
          ed.chain().focus().setTextAlign('right').run();
          return true;
        }
        // Ctrl+J -> Justify
        if (key === 'j' && !event.shiftKey && !event.altKey) {
          event.preventDefault();
          ed.chain().focus().setTextAlign('justify').run();
          return true;
        }
        // Ctrl+M / Ctrl+Shift+M -> Indent / Outdent
        if (key === 'm' && !event.altKey) {
          event.preventDefault();
          if (event.shiftKey) {
            ed.chain().focus().decreaseIndent().run();
          } else {
            ed.chain().focus().increaseIndent().run();
          }
          return true;
        }
        // Ctrl+] or Ctrl+Shift+> ('.') -> Increase Font Size
        if (event.key === ']' || (event.shiftKey && (event.key === '>' || event.key === '.'))) {
          event.preventDefault();
          stepFontSizeFromShortcut(ed, 1);
          return true;
        }
        // Ctrl+[ or Ctrl+Shift+< (',') -> Decrease Font Size
        if (event.key === '[' || (event.shiftKey && (event.key === '<' || event.key === ','))) {
          event.preventDefault();
          stepFontSizeFromShortcut(ed, -1);
          return true;
        }
        // Ctrl+Shift+7 / Ctrl+Shift+8 -> Numbered / Bulleted List (cross-layout via event.code)
        if (event.shiftKey && (event.code === 'Digit7' || event.key === '&')) {
          event.preventDefault();
          ed.chain().focus().toggleOrderedList().run();
          return true;
        }
        if (event.shiftKey && (event.code === 'Digit8' || event.key === '*')) {
          event.preventDefault();
          ed.chain().focus().toggleBulletList().run();
          return true;
        }
        // Ctrl+= -> Subscript, Ctrl+Shift+= (+) -> Superscript
        if ((event.key === '=' || event.key === '+') && !event.altKey) {
          event.preventDefault();
          if (event.shiftKey || event.key === '+') {
            ed.chain().focus().toggleSuperscript().run();
          } else {
            ed.chain().focus().toggleSubscript().run();
          }
          return true;
        }
        // Ctrl+Enter -> Insert Manual Page Break
        if (event.key === 'Enter' && !event.shiftKey && !event.altKey) {
          event.preventDefault();
          ed.chain().focus().setHorizontalRule().run();
          return true;
        }
        // Ctrl+Space or Ctrl+\ -> Clear Formatting
        if ((event.key === ' ' || event.key === '\\') && !event.shiftKey && !event.altKey) {
          event.preventDefault();
          ed.chain().focus().unsetAllMarks().unsetTextAlign().run();
          return true;
        }
        // Ctrl+Alt+1 / 2 / Ctrl+Shift+N -> Headings / Normal
        if (event.altKey && event.key === '1') {
          event.preventDefault();
          ed.chain().focus().setHeading({ level: 3 }).setTextAlign('center').run();
          return true;
        }
        if (event.altKey && event.key === '2') {
          event.preventDefault();
          ed.chain().focus().setHeading({ level: 4 }).run();
          return true;
        }
        if (key === 'n' && event.shiftKey && !event.altKey) {
          event.preventDefault();
          ed.chain().focus().setParagraph().run();
          return true;
        }

        return false;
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

  const editorRef = useRef<ReturnType<typeof useEditor>>(editor);

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  useEffect(() => {
    if (editor) {
      editor.setEditable(!readOnly);
    }
  }, [editor, readOnly]);

  // Measure real rendered A4 content height continuously
  useLayoutEffect(() => {
    const el = pageMeasureRef.current;
    if (!el) return;
    const measure = () => {
      setMeasuredContentPx(el.scrollHeight);
    };
    measure();
    const obs = new ResizeObserver(measure);
    obs.observe(el);
    return () => obs.disconnect();
  }, [html, documentFontSize, documentLineHeight, patientPreview]);

  // Sync external template/order switches cleanly without cursor jumps
  useEffect(() => {
    if (!editor || isInternalUpdate.current) return;
    const current = editor.getHTML();
    if ((html || '') !== current) {
      editor.commands.setContent(html || '<p></p>', { emitUpdate: false });
    }
  }, [html, editor]);

  // ESC exits Fullscreen or closes Find bar
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showShortcutsModal) {
          setShowShortcutsModal(false);
        } else if (showFindBar) {
          setShowFindBar(false);
        } else if (isFullscreen) {
          setIsFullscreen(false);
        }
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [isFullscreen, showFindBar, showShortcutsModal]);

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
      onDocumentFontSizeChange(clamped);
      return;
    }
    editor.chain().focus().setFontSize(`${clamped}px`).run();
    setSelectionFontSizePx(clamped);
  };

  const resetAllInlineFontSizes = () => {
    if (!editor) return;
    const raw = editor.getHTML();
    const cleaned = raw.replace(/font-size\s*:\s*[^;"']+;?/gi, '');
    editor.commands.setContent(cleaned, { emitUpdate: true });
    onChange(editor.getHTML());
    setSelectionFontSizePx(null);
  };

  // Compute exact A4 pagination count (including explicit manual page breaks)
  const manualBreakCount = (html.match(/data-page-break="true"/gi) || []).length;
  const contentOnlyPages = Math.max(1, Math.ceil((measuredContentPx - 4) / printablePageHeightPx));
  const estimatedPages = Math.max(contentOnlyPages, 1 + manualBreakCount);
  const lastPageUsedPx = Math.max(0, measuredContentPx - (estimatedPages - 1) * printablePageHeightPx);
  const pageFillPct = Math.min(100, Math.round((lastPageUsedPx / printablePageHeightPx) * 100));

  const handleAutoFitOnePage = () => {
    if (estimatedPages <= 1) return;
    if (onDocumentLineHeightChange && documentLineHeight > 1.1) {
      onDocumentLineHeightChange(1.1);
    }
    const targetFont = Math.max(10, Math.min(documentFontSize - 1, Math.floor((documentFontSize * printablePageHeightPx) / measuredContentPx)));
    onDocumentFontSizeChange(targetFont);
    setAutoFitToast(`Scaled to ${targetFont}px / 1.1 spacing for 1 A4 Page`);
    setTimeout(() => setAutoFitToast(null), 3000);
  };

  // Find & Replace helpers (operates safely inside ProseMirror text nodes preserving marks and tables)
  const countFindMatches = (): number => {
    if (!editor || !findText) return 0;
    const plain = editor.getText();
    const flags = matchCase ? 'g' : 'gi';
    const escaped = findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return (plain.match(new RegExp(escaped, flags)) || []).length;
  };

  const handleReplaceAll = () => {
    if (!editor || !findText || readOnly) return;
    const escaped = findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, matchCase ? 'g' : 'gi');
    const replacements: Array<{ start: number; end: number; text: string }> = [];

    editor.state.doc.descendants((node, pos) => {
      if (!node.isText || !node.text) return;
      let match: RegExpExecArray | null;
      regex.lastIndex = 0;
      while ((match = regex.exec(node.text)) !== null) {
        if (match[0].length === 0) break;
        replacements.push({
          start: pos + match.index,
          end: pos + match.index + match[0].length,
          text: replaceText
        });
      }
    });

    if (replacements.length > 0) {
      const tr = editor.state.tr;
      for (let i = replacements.length - 1; i >= 0; i--) {
        const r = replacements[i];
        tr.insertText(r.text, r.start, r.end);
      }
      editor.view.dispatch(tr);
      onChange(editor.getHTML());
      setAutoFitToast(`Replaced ${replacements.length} occurrence${replacements.length === 1 ? '' : 's'}`);
      setTimeout(() => setAutoFitToast(null), 2500);
    }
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
        Initializing Microsoft Word / Google Docs editor...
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
  const findMatchesCount = countFindMatches();

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 flex flex-col bg-[#edf2fa] select-none'
          : 'flex flex-col flex-1 min-h-0 bg-[#edf2fa] select-none'
      }
    >
      {/* Google Docs / Microsoft Word Top Document Header Strip */}
      <div className="bg-[#f8fafd] border-b border-slate-300 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-md bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900 truncate">
              {documentTitle || 'Clinical Diagnostic Report (A4 Document)'}
            </div>
            <div className="text-[10px] text-slate-500 flex items-center gap-2">
              <span>Paper: A4 (210 × 297 mm)</span>
              <span>•</span>
              <span>
                {printMode === 'LETTERHEAD' ? `Letterhead (${safeTopMm}mm top)` : 'Plain A4'}
              </span>
            </div>
          </div>
        </div>

        {/* Live A4 Page Count Pill + Quick Docs Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border flex items-center gap-1.5 ${
              estimatedPages === 1
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                : 'bg-amber-50 text-amber-800 border-amber-300'
            }`}
            title="Live estimate of physical A4 sheets required when printing"
          >
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>
              {estimatedPages === 1
                ? `Fits 1 A4 Page (${pageFillPct}% used)`
                : `${estimatedPages} A4 Pages Needed`}
            </span>
          </div>

          {estimatedPages > 1 && (
            <button
              type="button"
              onClick={handleAutoFitOnePage}
              className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-600 hover:bg-sky-700 text-white shadow-xs cursor-pointer"
              title="Automatically scale font & gap to fit neatly onto 1 A4 page"
            >
              Fit 1 Page
            </button>
          )}

          {autoFitToast && (
            <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
              {autoFitToast}
            </span>
          )}

          {/* Save & Preview inside Docs bar */}
          {onSaveDraft && (
            <button
              type="button"
              onClick={onSaveDraft}
              title="Save Draft (Ctrl+S)"
              className="h-7 px-2.5 text-xs font-semibold bg-white border border-slate-300 hover:bg-slate-100 rounded-md text-slate-700 flex items-center gap-1 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 text-slate-600" />
              Save
            </button>
          )}
          {onOpenPrintPreview && (
            <button
              type="button"
              onClick={onOpenPrintPreview}
              title="A4 Print Preview (Ctrl+P)"
              className="h-7 px-2.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 rounded-md text-white flex items-center gap-1 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              A4 Preview
            </button>
          )}

          {/* Zoom selector */}
          <select
            value={zoomScale}
            onChange={(e) => setZoomScale(Number(e.target.value))}
            aria-label="Page Zoom"
            className="h-7 px-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-md text-slate-700 cursor-pointer"
          >
            {ZOOM_OPTIONS.map((z) => (
              <option key={z.value} value={z.value}>
                Zoom {z.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setShowFindBar((s) => !s);
              setTimeout(() => findInputRef.current?.focus(), 40);
            }}
            title="Find & Replace (Ctrl+F / Ctrl+H)"
            className={`h-7 px-2 rounded-md border text-xs flex items-center gap-1 cursor-pointer ${
              showFindBar
                ? 'bg-blue-100 border-blue-300 text-blue-800'
                : 'bg-white border-slate-300 hover:bg-slate-100 text-slate-700'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowShortcutsModal((s) => !s)}
            title="MS Word Keyboard Shortcuts"
            className={`h-7 px-2 rounded-md border text-xs flex items-center gap-1 cursor-pointer ${
              showShortcutsModal
                ? 'bg-blue-100 border-blue-300 text-blue-800'
                : 'bg-white border-slate-300 hover:bg-slate-100 text-slate-700'
            }`}
          >
            <Keyboard className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Expand Fullscreen Docs Workspace'}
            className="h-7 px-2 rounded-md bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 flex items-center gap-1 text-xs font-semibold cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isFullscreen ? 'Exit Full' : 'Full Docs'}</span>
          </button>
        </div>
      </div>

      {/* MS Word / Google Docs Formatting Ribbon Toolbar */}
      <div className="bg-[#f0f4f9] border-b border-slate-300 px-3 py-1.5 flex items-center gap-1 flex-wrap shrink-0 z-20">
        {/* Undo / Redo */}
        <div className="flex items-center gap-0.5 pr-1.5 border-r border-slate-300">
          <button
            type="button"
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            title="Undo (Ctrl+Z)"
            className="p-1.5 rounded hover:bg-white disabled:opacity-35 text-slate-700"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
            title="Redo (Ctrl+Y)"
            className="p-1.5 rounded hover:bg-white disabled:opacity-35 text-slate-700"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>

        {/* Style + Font Family */}
        <div className="flex items-center gap-1 pr-1.5 border-r border-slate-300">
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
            title="Paragraph Style (Ctrl+Alt+1 Title, Ctrl+Alt+2 Subheading, Ctrl+Shift+N Normal)"
            className="h-7 px-2 text-xs font-medium bg-white border border-slate-300 rounded text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
          >
            <option value="p">Normal text</option>
            <option value="h3">Title (Centered)</option>
            <option value="h4">Subheading</option>
          </select>

          <select
            value={currentFontFamily}
            onChange={(e) => editor.chain().focus().setFontFamily(e.target.value).run()}
            title="Font Family"
            className="h-7 px-2 text-xs font-medium bg-white border border-slate-300 rounded text-slate-800 max-w-[140px] focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
          >
            {FONT_FAMILIES.map((f) => (
              <option key={f.label} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </div>

        {/* Font Size Widget (Word Ctrl+] / Ctrl+[) */}
        <div
          className="flex items-center bg-white border border-slate-300 rounded overflow-hidden mr-0.5"
          title={
            selectionEmpty
              ? 'Whole Report Font Size (Ctrl+[ to shrink, Ctrl+] to enlarge)'
              : 'Selected Text Font Size'
          }
        >
          <button
            type="button"
            onClick={() => applyFontSize(activeEffectiveFontSize - 1)}
            disabled={activeEffectiveFontSize <= 10}
            className="px-1.5 py-1 hover:bg-slate-100 disabled:opacity-35 text-slate-700 border-r border-slate-200 cursor-pointer"
            title="Decrease Font Size (Ctrl+[)"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <select
            value={activeEffectiveFontSize}
            onChange={(e) => applyFontSize(Number(e.target.value))}
            aria-label="Font Size"
            className="h-7 px-1 text-xs font-semibold bg-white text-slate-800 focus:outline-none cursor-pointer"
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
            className="px-1.5 py-1 hover:bg-slate-100 disabled:opacity-35 text-slate-700 border-l border-slate-200 cursor-pointer"
            title="Increase Font Size (Ctrl+])"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {!selectionEmpty && selectionFontSizePx !== null && (
          <button
            type="button"
            onClick={() => editor.chain().focus().unsetFontSize().run()}
            className="px-1.5 py-1 text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 rounded hover:bg-amber-100 mr-0.5 cursor-pointer"
            title="Reset selected text back to document font size"
          >
            Reset
          </button>
        )}

        {/* Formatting Marks */}
        <div className="flex items-center gap-0.5 pr-1.5 border-r border-slate-300">
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBold().run()}
            title="Bold (Ctrl+B)"
            className={`p-1.5 rounded ${editor.isActive('bold') ? 'bg-blue-200/80 text-blue-900' : 'hover:bg-white text-slate-700'}`}
          >
            <Bold className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleItalic().run()}
            title="Italic (Ctrl+I)"
            className={`p-1.5 rounded ${editor.isActive('italic') ? 'bg-blue-200/80 text-blue-900' : 'hover:bg-white text-slate-700'}`}
          >
            <Italic className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            title="Underline (Ctrl+U)"
            className={`p-1.5 rounded ${editor.isActive('underline') ? 'bg-blue-200/80 text-blue-900' : 'hover:bg-white text-slate-700'}`}
          >
            <UnderlineIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleStrike().run()}
            title="Strikethrough"
            className={`p-1.5 rounded ${editor.isActive('strike') ? 'bg-blue-200/80 text-blue-900' : 'hover:bg-white text-slate-700'}`}
          >
            <Strikethrough className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleSubscript().run()}
            title="Subscript (Ctrl+=)"
            className={`p-1.5 rounded ${editor.isActive('customSubscript') ? 'bg-blue-200/80 text-blue-900' : 'hover:bg-white text-slate-700'}`}
          >
            <SubscriptIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleSuperscript().run()}
            title="Superscript (Ctrl+Shift+=)"
            className={`p-1.5 rounded ${editor.isActive('customSuperscript') ? 'bg-blue-200/80 text-blue-900' : 'hover:bg-white text-slate-700'}`}
          >
            <SuperscriptIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => cycleSelectionCase(editor)}
            disabled={selectionEmpty}
            title="Change Case: UPPER / lower / Title (Shift+F3)"
            className="p-1.5 rounded hover:bg-white disabled:opacity-35 text-slate-700"
          >
            <CaseSensitive className="w-4 h-4" />
          </button>

          {/* Text Color */}
          <div className="relative" ref={colorMenuRef}>
            <button
              type="button"
              onClick={() => {
                setShowColorMenu((s) => !s);
                setShowHighlightMenu(false);
                setShowTableMenu(false);
              }}
              title="Text Color"
              className="p-1.5 rounded hover:bg-white text-slate-700 flex items-center"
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

          {/* Highlight Color */}
          <div className="relative" ref={highlightMenuRef}>
            <button
              type="button"
              onClick={() => {
                setShowHighlightMenu((s) => !s);
                setShowColorMenu(false);
                setShowTableMenu(false);
              }}
              title="Text Highlight Color"
              className={`p-1.5 rounded flex items-center ${editor.isActive('highlight') ? 'bg-amber-200/80 text-amber-900' : 'hover:bg-white text-slate-700'}`}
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

        {/* Alignment & Indent (MS Word Ctrl+L/E/R/J & Ctrl+M) */}
        <div className="flex items-center gap-0.5 pr-1.5 border-r border-slate-300">
          <button
            type="button"
            onClick={() => editor.chain().focus().setTextAlign('left').run()}
            title="Align Left (Ctrl+L)"
            className={`p-1.5 rounded ${editor.isActive({ textAlign: 'left' }) ? 'bg-blue-200/80 text-blue-900' : 'hover:bg-white text-slate-700'}`}
          >
            <AlignLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().setTextAlign('center').run()}
            title="Center Align (Ctrl+E)"
            className={`p-1.5 rounded ${editor.isActive({ textAlign: 'center' }) ? 'bg-blue-200/80 text-blue-900' : 'hover:bg-white text-slate-700'}`}
          >
            <AlignCenter className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().setTextAlign('right').run()}
            title="Align Right (Ctrl+R)"
            className={`p-1.5 rounded ${editor.isActive({ textAlign: 'right' }) ? 'bg-blue-200/80 text-blue-900' : 'hover:bg-white text-slate-700'}`}
          >
            <AlignRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().setTextAlign('justify').run()}
            title="Justify (Ctrl+J)"
            className={`p-1.5 rounded ${editor.isActive({ textAlign: 'justify' }) ? 'bg-blue-200/80 text-blue-900' : 'hover:bg-white text-slate-700'}`}
          >
            <AlignJustify className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().decreaseIndent().run()}
            title="Decrease Indent (Ctrl+Shift+M / Shift+Tab)"
            className="p-1.5 rounded hover:bg-white text-slate-700"
          >
            <IndentDecrease className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().increaseIndent().run()}
            title="Increase Indent (Ctrl+M)"
            className="p-1.5 rounded hover:bg-white text-slate-700"
          >
            <IndentIncrease className="w-4 h-4" />
          </button>
        </div>

        {/* Lists & Line Spacing */}
        <div className="flex items-center gap-1 pr-1.5 border-r border-slate-300">
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            title="Bulleted List (Ctrl+Shift+L)"
            className={`p-1.5 rounded ${editor.isActive('bulletList') ? 'bg-blue-200/80 text-blue-900' : 'hover:bg-white text-slate-700'}`}
          >
            <List className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            title="Numbered List (Ctrl+Shift+7)"
            className={`p-1.5 rounded ${editor.isActive('orderedList') ? 'bg-blue-200/80 text-blue-900' : 'hover:bg-white text-slate-700'}`}
          >
            <ListOrdered className="w-4 h-4" />
          </button>

          {onDocumentLineHeightChange && (
            <select
              value={documentLineHeight}
              onChange={(e) => onDocumentLineHeightChange(Number(e.target.value))}
              title="Line & Paragraph Spacing"
              className="h-7 px-1.5 text-xs font-medium bg-white border border-slate-300 rounded text-slate-800 focus:outline-none cursor-pointer"
            >
              {LINE_HEIGHT_OPTIONS.map((lh) => (
                <option key={lh.value} value={lh.value}>
                  Gap: {lh.label}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Table, Page Break & Clear Formatting */}
        <div className="relative flex items-center gap-1" ref={tableMenuRef}>
          <button
            type="button"
            onClick={() => {
              setShowTableMenu((s) => !s);
              setShowColorMenu(false);
              setShowHighlightMenu(false);
            }}
            className={`h-7 px-2 text-xs font-semibold rounded border flex items-center gap-1 cursor-pointer ${
              isInTable
                ? 'bg-blue-100 border-blue-400 text-blue-900'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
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

          <button
            type="button"
            onClick={() => editor.chain().focus().setHorizontalRule().run()}
            title="Insert Page Break (Ctrl+Enter)"
            className="p-1.5 rounded hover:bg-white text-slate-700"
          >
            <SeparatorHorizontal className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => editor.chain().focus().unsetAllMarks().unsetTextAlign().run()}
            title="Clear Formatting (Ctrl+Space)"
            className="p-1.5 rounded hover:bg-white text-slate-600"
          >
            <Eraser className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={resetAllInlineFontSizes}
            title="Normalize All Text to Uniform Document Font Size"
            className="h-7 px-2 text-[11px] font-medium bg-white border border-slate-300 rounded hover:bg-slate-50 text-slate-700 cursor-pointer"
          >
            Uniform Size
          </button>
        </div>
      </div>

      {/* Inline Find & Replace Strip (Ctrl+F / Ctrl+H) */}
      {showFindBar && (
        <div className="bg-white border-b border-slate-300 px-3 py-1.5 flex flex-wrap items-center gap-2 text-xs shrink-0">
          <Search className="w-3.5 h-3.5 text-slate-400" />
          <input
            ref={findInputRef}
            type="text"
            value={findText}
            onChange={(e) => setFindText(e.target.value)}
            placeholder="Find text..."
            className="h-7 px-2 border border-slate-300 rounded text-slate-900 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 w-40"
          />
          <input
            type="text"
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            placeholder="Replace with..."
            className="h-7 px-2 border border-slate-300 rounded text-slate-900 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 w-40"
          />
          <label className="flex items-center gap-1 text-[11px] text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={matchCase}
              onChange={(e) => setMatchCase(e.target.checked)}
              className="rounded"
            />
            Match case
          </label>
          {findText && (
            <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
              {findMatchesCount} match{findMatchesCount === 1 ? '' : 'es'}
            </span>
          )}
          <button
            type="button"
            onClick={handleReplaceAll}
            disabled={!findText || findMatchesCount === 0}
            className="h-7 px-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white font-semibold rounded cursor-pointer"
          >
            Replace All
          </button>
          <button
            type="button"
            onClick={() => setShowFindBar(false)}
            className="p-1 hover:bg-slate-100 rounded text-slate-500 ml-auto cursor-pointer"
            title="Close (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* MS Word Keyboard Shortcuts Reference Drawer */}
      {showShortcutsModal && (
        <div className="bg-slate-900 text-slate-100 px-4 py-3 text-xs border-b border-slate-700 shrink-0">
          <div className="flex items-center justify-between mb-2">
            <span className="font-bold text-sky-300 flex items-center gap-1.5">
              <Keyboard className="w-4 h-4" />
              Microsoft Word / Google Docs Shortcuts Enabled Inside Editor
            </span>
            <button
              type="button"
              onClick={() => setShowShortcutsModal(false)}
              className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1">
            {WORD_SHORTCUTS_LIST.map(([keys, desc]) => (
              <div key={keys} className="flex items-center justify-between gap-2 py-0.5 border-b border-slate-800">
                <span className="font-mono text-[11px] text-amber-300 font-semibold">{keys}</span>
                <span className="text-slate-300 text-right">{desc}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Read-only Authorization Lock Banner */}
      {readOnly && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs font-bold text-amber-900 flex items-center justify-between">
          <span>Report Authorized &amp; Digitally Signed — Editing is locked. Use &ldquo;Issue Addendum / Amendment&rdquo; below to record corrections.</span>
        </div>
      )}

      {/* Google Docs / MS Word Ruler + True A4 Paper Scroll Workspace */}
      <div className="flex-1 overflow-auto p-3 sm:p-5 select-text flex flex-col items-center">
        <div
          className="origin-top transition-transform flex flex-col items-center"
          style={{
            transform: zoomScale === 1 ? undefined : `scale(${zoomScale})`,
            transformOrigin: 'top center',
            marginBottom: zoomScale < 1 ? `${Math.round((zoomScale - 1) * (estimatedPages * printablePageHeightPx))}px` : undefined,
          }}
        >
          {/* Classic Document Horizontal Ruler (794px A4 width) */}
          <div
            style={{ width: `${A4_WIDTH_PX}px` }}
            className="h-5 bg-white border border-b-0 border-slate-300 flex items-end px-[46px] justify-between text-[9px] font-mono text-slate-400 select-none shrink-0"
          >
            {[0, 1, 2, 3, 4, 5, 6, 7].map((inch) => (
              <div key={inch} className="flex flex-col items-center">
                <span>{inch === 0 ? '' : inch}</span>
                <div className="w-px h-1.5 bg-slate-400 mt-0.5" />
              </div>
            ))}
          </div>

          {/* Authentic A4 White Paper Sheet (210mm width = 794px) with Visual Page Break Guides */}
          <div
            style={{
              width: `${A4_WIDTH_PX}px`,
              minHeight: `${Math.max(printablePageHeightPx + 40, estimatedPages * printablePageHeightPx)}px`,
              fontFamily: "'Times New Roman', Georgia, Times, serif",
              fontSize: `${documentFontSize}px`,
              lineHeight: documentLineHeight,
            }}
            className="relative bg-white shadow-[0_2px_14px_rgba(15,23,42,0.16)] border border-slate-300 px-[46px] py-5 flex flex-col shrink-0"
          >
            {/* Visual A4 Page Break Lines (shown dynamically whenever content spans > 1 A4 page) */}
            {Array.from({ length: Math.max(0, estimatedPages - 1) }, (_, idx) => {
              const breakTop = (idx + 1) * printablePageHeightPx;
              return (
                <div
                  key={idx}
                  style={{ top: `${breakTop}px` }}
                  className="pointer-events-none select-none absolute left-0 right-0 z-10 flex items-center"
                >
                  <div className="w-full border-t-2 border-dashed border-amber-500/80 relative">
                    <span className="absolute right-2 -top-3 bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded text-[10px] font-sans font-bold shadow-2xs">
                      ✂ Page {idx + 1} Ends (A4 Printable Limit) — Page {idx + 2} Below
                    </span>
                  </div>
                </div>
              );
            })}

            {/* Measured Clinical A4 Content Block (Demographics Strip + Body + Doctor Sign-off) */}
            <div ref={pageMeasureRef} className="flex flex-col">
              {/* Live Print Stationery Patient Strip Preview */}
              {patientPreview && (
                <div
                  className="select-none pointer-events-none"
                  style={{
                    fontFamily: "'Times New Roman', Georgia, Times, serif",
                    fontSize: `${Math.max(15.5, Math.min(18, documentFontSize + 1))}px`,
                    lineHeight: 1.3,
                    marginBottom: '22px',
                  }}
                >
                  <div className="border-t border-b border-black py-1.5 px-0.5 text-black">
                    <table style={{ width: '100%', borderCollapse: 'collapse', border: 'none' }}>
                      <tbody>
                        <tr>
                          <td style={{ border: 'none', padding: '1px 6px 1px 0', width: '21%', fontWeight: 700, whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                            Patient&apos;s Name :-
                          </td>
                          <td style={{ border: 'none', padding: '1px 10px 1px 0', width: '47%', textTransform: 'uppercase', fontWeight: 600, verticalAlign: 'top' }}>
                            {patientPreview.patientName}
                          </td>
                          <td style={{ border: 'none', padding: '1px 6px 1px 0', width: '13%', fontWeight: 700, whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                            Age/Sex :-
                          </td>
                          <td style={{ border: 'none', padding: '1px 0', width: '19%', fontWeight: 600, whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                            {patientPreview.ageSex}
                          </td>
                        </tr>
                        <tr>
                          <td style={{ border: 'none', padding: '1px 6px 1px 0', fontWeight: 700, whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                            Consultant By :-
                          </td>
                          <td style={{ border: 'none', padding: '1px 10px 1px 0', textTransform: 'uppercase', fontWeight: 600, verticalAlign: 'top' }}>
                            {patientPreview.referredBy}
                          </td>
                          <td style={{ border: 'none', padding: '1px 6px 1px 0', fontWeight: 700, whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                            Date :-
                          </td>
                          <td style={{ border: 'none', padding: '1px 0', fontWeight: 600, whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                            {patientPreview.dateStr}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Main Editable Clinical Document Surface */}
              <div
                className="atlas-doc-page-body"
                style={
                  {
                    '--atlas-doc-font-size': `${documentFontSize}px`,
                    '--atlas-doc-line-height': `${documentLineHeight}`,
                  } as React.CSSProperties
                }
              >
                <EditorContent editor={editor} />
              </div>

              {/* Authorizing Doctor Footer Preview */}
              {patientPreview?.doctorName && (
                <div
                  className="mt-4 pt-1 flex justify-end select-none pointer-events-none"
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
        </div>
      </div>

      {/* MS Word / Google Docs Bottom Status Bar */}
      <div className="bg-[#f0f4f9] border-t border-slate-300 px-3 py-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 shrink-0">
        <div className="flex flex-wrap items-center gap-3">
          <span>
            Pages Needed: <strong className={estimatedPages === 1 ? 'text-emerald-700' : 'text-amber-700'}>{estimatedPages} A4</strong>
          </span>
          <span>•</span>
          <span>Words: <strong>{wordCount}</strong></span>
          <span>•</span>
          <span>
            Mode:{' '}
            <strong className="text-slate-800">
              {selectionEmpty
                ? `Whole Report (${documentFontSize}px / ${Math.round(documentFontSize * 0.75 * 10) / 10}pt)`
                : `Text Selection (${activeEffectiveFontSize}px)`}
            </strong>
          </span>
        </div>
        <span className="hidden md:inline text-slate-500">
          Word Shortcuts: Ctrl+B/I/U • Ctrl+L/E/R/J Align • Ctrl+[/] Size • Shift+F3 Case • Ctrl+H Replace • Ctrl+P Print
        </span>
      </div>
    </div>
  );
};
