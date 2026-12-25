import { useRouteError } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Shown inside the layout when a page throws while rendering or loading. */
export function RouteError() {
  const error = useRouteError();
  const message = error instanceof Error ? error.message : 'Erro inesperado.';

  return (
    <div role="alert" className="flex h-full flex-col items-center justify-center gap-3 text-center">
      <AlertTriangle className="h-8 w-8 text-destructive" aria-hidden="true" />
      <h1 className="text-lg font-semibold text-foreground">Algo deu errado</h1>
      <p className="max-w-sm text-sm text-muted-foreground">{message}</p>
      <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
        Recarregar
      </Button>
    </div>
  );
}
