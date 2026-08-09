import React, { useMemo } from 'react';

interface RichTextContentProps {
  content: string;
  className?: string;
}

/**
 * Renders board item content. If content contains HTML tags, renders as rich text.
 * Plain text (legacy content) is rendered as a simple paragraph.
 */
export const RichTextContent: React.FC<RichTextContentProps> = ({ content, className = '' }) => {
  const isHtml = useMemo(() => /<[a-z][\s\S]*>/i.test(content), [content]);

  if (!isHtml) {
    return (
      <p className={`text-sm text-gray-800 whitespace-pre-wrap line-clamp-6 overflow-hidden ${className}`}>
        {content}
      </p>
    );
  }

  return (
    <div
      className={`prose prose-sm max-w-none text-gray-800 overflow-hidden line-clamp-6 [&_a]:text-blue-600 [&_a]:underline ${className}`}
      dangerouslySetInnerHTML={{ __html: content }}
    />
  );
};
