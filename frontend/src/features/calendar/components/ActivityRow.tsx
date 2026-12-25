import { AlertTriangle, Clock, FileText, Paperclip, Repeat, Trash2 } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { PRIORITY_OPTIONS, RECURRENCE_LABELS, formatDuration } from '../constants';
import type { Activity } from '../types/calendar.types';

const PRIORITY_BAR = Object.fromEntries(PRIORITY_OPTIONS.map((p) => [p.value, p.barClass]));

// Row actions appear on hover/focus, and always on touch devices (no hover there).
const REVEAL = 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100';

interface ActivityRowProps {
  activity: Activity;
  overdue: boolean;
  onToggle: (activity: Activity) => void;
  onOpen: (activity: Activity) => void;
  onDelete: (activity: Activity) => void;
}

export function ActivityRow({ activity, overdue, onToggle, onOpen, onDelete }: ActivityRowProps) {
  const hasNotes = activity.description !== '' && activity.description !== '<p></p>';

  return (
    <li
      className={cn(
        'group relative flex items-start gap-3 overflow-hidden rounded-md border p-3 transition-colors',
        activity.completed && 'border-border/50 bg-muted/20 opacity-60',
        !activity.completed && overdue && 'border-destructive/40 bg-destructive/5 hover:border-destructive/60',
        !activity.completed && !overdue && 'hover:border-muted-foreground/40',
      )}
    >
      {activity.priority && !activity.completed && (
        <div className={cn('absolute bottom-0 left-0 top-0 w-1', PRIORITY_BAR[activity.priority])} aria-hidden="true" />
      )}

      <Checkbox
        checked={activity.completed}
        onCheckedChange={() => onToggle(activity)}
        className="mt-0.5"
        aria-label={`Marcar "${activity.title}" como ${activity.completed ? 'pendente' : 'concluída'}`}
      />

      <button
        type="button"
        className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        onClick={() => onOpen(activity)}
        aria-label={`Abrir detalhes de "${activity.title}"`}
      >
        <span className="flex items-center gap-1.5">
          {overdue && <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-destructive" aria-hidden="true" />}
          <span
            className={cn(
              'block truncate text-sm',
              activity.completed && 'text-muted-foreground line-through',
              !activity.completed && overdue && 'text-destructive',
              !activity.completed && !overdue && 'text-foreground',
            )}
          >
            {activity.title}
          </span>
        </span>

        <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {activity.startTime && (
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {activity.startTime}
              {activity.duration ? ` (${formatDuration(activity.duration)})` : ''}
            </span>
          )}
          {overdue && <span className="font-medium text-destructive">Atrasado</span>}
          {activity.recurrence !== 'none' && (
            <span className="flex items-center gap-1">
              <Repeat className="h-3 w-3" aria-hidden="true" />
              {RECURRENCE_LABELS[activity.recurrence]}
            </span>
          )}
          {hasNotes && <FileText className="h-3 w-3" aria-label="Tem notas" />}
          {activity.attachments.length > 0 && (
            <span className="flex items-center gap-1" title={`${activity.attachments.length} anexo(s)`}>
              <Paperclip className="h-3 w-3" aria-hidden="true" />
              {activity.attachments.length}
            </span>
          )}
        </span>
      </button>

      <button
        type="button"
        onClick={() => onDelete(activity)}
        className={cn(
          'p-1 text-muted-foreground transition-opacity hover:text-destructive focus-visible:opacity-100',
          REVEAL,
        )}
        aria-label={`Remover "${activity.title}"`}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </li>
  );
}
