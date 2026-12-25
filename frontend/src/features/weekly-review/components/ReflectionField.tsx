import { RichTextEditor } from '@/components/rich-text/RichTextEditor';
import { htmlTextLength } from '@/lib/sanitize';

export const REFLECTION_MAX_LENGTH = 500;

export interface ReflectionFieldProps {
  id: string;
  emoji: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
}

export function ReflectionField({
  id,
  emoji,
  label,
  placeholder,
  value,
  onChange,
  error,
  disabled = false,
}: ReflectionFieldProps) {
  const counterId = `${id}-counter`;
  const errorId = `${id}-error`;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {emoji} {label}
      </label>

      <RichTextEditor
        id={id}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
        hideToolbarWhenDisabled
        invalid={!!error}
        maxLength={REFLECTION_MAX_LENGTH}
        features={['bold', 'italic', 'underline', 'bulletList', 'orderedList']}
        aria-describedby={[counterId, error ? errorId : null].filter(Boolean).join(' ')}
      />

      <div id={counterId} aria-live="polite" className="text-xs text-muted-foreground">
        {htmlTextLength(value)} / {REFLECTION_MAX_LENGTH} caracteres
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
