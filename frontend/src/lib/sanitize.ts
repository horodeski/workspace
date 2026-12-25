import DOMPurify from 'dompurify';

/**
 * Same allow-list as the backend sanitizer. The server already sanitizes on
 * write; this is defense in depth for anything rendered as raw HTML.
 */
const ALLOWED_TAGS = ['p', 'br', 'strong', 'em', 'u', 's', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'blockquote', 'code', 'a'];
const ALLOWED_ATTR = ['href', 'target', 'rel'];

// Links open in a new tab without giving the target page access to this one.
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A') {
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer');
  }
});

export function sanitizeHtml(dirty: string): string {
  return DOMPurify.sanitize(dirty, { ALLOWED_TAGS, ALLOWED_ATTR });
}

/** Visible text length of an HTML string (tags ignored, entities decoded). */
export function htmlTextLength(html: string): number {
  if (!html) return 0;
  return (new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '').length;
}

export function isHtmlEmpty(html: string): boolean {
  return html.replace(/<[^>]*>/g, '').trim().length === 0;
}
