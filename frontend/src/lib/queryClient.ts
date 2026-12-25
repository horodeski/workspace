import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ApiError } from './api';
import { getErrorMessage } from './errors';

/** Session expiry is handled by the auth layer; everything else surfaces as a toast. */
function notify(error: unknown, fallback: string) {
  if (error instanceof ApiError && error.status === 401) return;
  toast.error(getErrorMessage(error, fallback));
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    // Only report failures the user can see (background refetches keep stale data quietly).
    onError: (error, query) => {
      if (query.state.data === undefined) notify(error, 'Não foi possível carregar os dados.');
    },
  }),
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      // Mutations that handle their own errors (inline form messages) opt out.
      if (mutation.meta?.silent) return;
      notify(error, 'Não foi possível concluir a ação.');
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) =>
        !(error instanceof ApiError && error.status >= 400 && error.status < 500) && failureCount < 2,
    },
  },
});

declare module '@tanstack/react-query' {
  interface Register {
    mutationMeta: { silent?: boolean };
  }
}
