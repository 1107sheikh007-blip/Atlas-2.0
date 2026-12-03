import DOMPurify from 'dompurify';

const ALLOWED_TAGS = [
  'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'sub', 'sup',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'ul', 'ol', 'li', 'blockquote', 'pre', 'code',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'colgroup', 'col',
  'div', 'span', 'hr', 'img'
];

const ALLOWED_ATTR = [
  'style', 'class', 'colspan', 'rowspan', 'data-page-break',
  'data-colwidth', 'width', 'height', 'align', 'valign', 'border', 'cellpadding', 'cellspacing',
  'src', 'alt'
];

/**
 * Sanitizes clinical report HTML before rendering in TipTap, PrintView, or PDF generation.
 * Strips scripts, event handlers, iframes, and javascript: URLs while preserving safe report layout markup.
 */
export function sanitizeClinicalHtml(html?: string | null): string {
  const raw = String(html || '');
  if (!raw.trim()) return '';

  if (typeof window !== 'undefined' && typeof DOMPurify?.sanitize === 'function') {
    const clean = DOMPurify.sanitize(raw, {
      ALLOWED_TAGS,
      ALLOWED_ATTR,
      ALLOW_DATA_ATTR: false,
      ADD_ATTR: ['data-page-break', 'data-colwidth'],
      FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'textarea', 'select', 'svg', 'math'],
      FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur'],
      ALLOWED_URI_REGEXP: /^(?:(?:https?|data:image\/(?:png|jpeg|jpg|gif|webp));)/i
    });
    return String(clean);
  }

  // Fallback for non-DOM test environments
  return raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
}

/**
 * Escapes plain text before interpolation into raw HTML template strings.
 */
export function escapeHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Extracts readable plain text from clinical HTML for empty-content & placeholder validation.
 */
export function stripHtmlToText(html?: string | null): string {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
