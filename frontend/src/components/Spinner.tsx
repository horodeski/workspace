import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('animate-spin', className)} aria-hidden="true" />;
}

interface PageLoadingProps {
  label?: string;
  className?: string;
}

/** Centered spinner + label used while a page's first data load is in flight. */
export function PageLoading({ label = 'Carregando...', className }: PageLoadingProps) {
  return (
    <div
      role="status"
      className={cn('flex h-full min-h-[12rem] flex-col items-center justify-center gap-3 text-muted-foreground', className)}
    >
      <Spinner className="h-6 w-6" />
      <span className="text-sm">{label}</span>
    </div>
  );
}
