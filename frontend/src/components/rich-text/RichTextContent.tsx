import { useMemo } from 'react';
import { cn } from '@/lib/utils';
import { sanitizeHtml } from '@/lib/sanitize';

interface RichTextContentProps {
  content: string;
  className?: string;
}

const LOOKS_LIKE_HTML = /<[a-z][\s\S]*>/i;

/**
 * Renders stored rich text. Legacy plain-text content is shown as a paragraph;
 * HTML is sanitized before it reaches the DOM.
 */
export function RichTextContent({ content, className }: RichTextContentProps) {
  const html = useMemo(() => (LOOKS_LIKE_HTML.test(content) ? sanitizeHtml(content) : null), [content]);

  if (html === null) {
    return <p className={cn('whitespace-pre-wrap break-words text-sm', className)}>{content}</p>;
  }

  return <div className={cn('rich-text text-sm', className)} dangerouslySetInnerHTML={{ __html: html }} />;
}
