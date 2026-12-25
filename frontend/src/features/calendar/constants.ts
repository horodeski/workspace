import type { PriorityType, RecurrenceType } from './types/calendar.types';

export const RECURRENCE_OPTIONS: { value: RecurrenceType; label: string }[] = [
  { value: 'weekday', label: 'Dias úteis' },
  { value: 'daily', label: 'Diariamente' },
  { value: 'weekly', label: 'Semanalmente' },
  { value: 'monthly', label: 'Mensalmente' },
  { value: 'none', label: 'Não repete' },
];

export const RECURRENCE_LABELS = Object.fromEntries(
  RECURRENCE_OPTIONS.map((option) => [option.value, option.label]),
) as Record<RecurrenceType, string>;

export const PRIORITY_OPTIONS: { value: PriorityType; label: string; textClass: string; barClass: string }[] = [
  { value: 'low', label: 'Baixa', textClass: 'text-blue-400', barClass: 'bg-blue-400' },
  { value: 'medium', label: 'Média', textClass: 'text-yellow-400', barClass: 'bg-yellow-400' },
  { value: 'high', label: 'Alta', textClass: 'text-orange-400', barClass: 'bg-orange-400' },
  { value: 'urgent', label: 'Urgente', textClass: 'text-red-400', barClass: 'bg-red-500' },
];

export const DURATION_OPTIONS = Array.from({ length: 96 }, (_, i) => (i + 1) * 5);

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}min` : `${h}h`;
}

// Mirrors the backend's ACTIVITY_ALLOWED_MIMES / MAX_FILE_SIZE_MB.
export const ATTACHMENT_ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf,text/plain';
export const ATTACHMENT_MAX_MB = 10;

export const DEFAULT_RECURRENCE: RecurrenceType = 'weekday';
