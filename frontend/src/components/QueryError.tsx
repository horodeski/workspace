import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getErrorMessage } from '@/lib/errors';

interface QueryErrorProps {
  error: unknown;
  onRetry?: () => void;
  className?: string;
}

/** Inline error state for a failed query (the toast is transient; this stays). */
export function QueryError({ error, onRetry, className }: QueryErrorProps) {
  return (
    <div role="alert" className={`flex flex-col items-center justify-center gap-3 py-12 text-center ${className ?? ''}`}>
      <AlertCircle className="h-8 w-8 text-destructive" aria-hidden="true" />
      <p className="max-w-xs text-sm text-muted-foreground">
        {getErrorMessage(error, 'Não foi possível carregar os dados.')}
      </p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Tentar novamente
        </Button>
      )}
    </div>
  );
}
