import { ApiError } from './api';

/** Human-readable message for anything thrown by an API call. */
export function getErrorMessage(error: unknown, fallback = 'Algo deu errado. Tente novamente.'): string {
  if (error instanceof ApiError) {
    const details = (error.body as { details?: { message: string }[] } | undefined)?.details;
    if (error.status === 400 && details?.length) return details.map((d) => d.message).join('. ');
    return error.message || fallback;
  }
  if (error instanceof TypeError) return 'Não foi possível conectar ao servidor.';
  return fallback;
}
