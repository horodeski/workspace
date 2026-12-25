import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { CalendarDays, Moon, Plus, Sun, Sunset } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDeleteDialog } from '@/components/ConfirmDeleteDialog';
import { QueryError } from '@/components/QueryError';
import { PageLoading } from '@/components/Spinner';
import { useNow } from '@/hooks/useNow';
import { useActivitiesForDate, useDeleteActivity, useToggleActivity } from '../hooks/useActivities';
import { useCalendarStore } from '../hooks/useCalendarStore';
import type { Activity } from '../types/calendar.types';
import { PERIOD_ORDER, groupActivitiesByPeriod, isActivityOverdue, type TimePeriod } from '../utils/activityStatus';
import { ActivityRow } from './ActivityRow';
import { CreateActivityDialog } from './ActivityDialogs';

const PERIOD_CONFIG: Record<TimePeriod, { label: string; icon: typeof Sun }> = {
  morning: { label: 'Manhã', icon: Sun },
  afternoon: { label: 'Tarde', icon: Sunset },
  evening: { label: 'Noite', icon: Moon },
  'no-time': { label: 'Sem horário', icon: CalendarDays },
};

export function ActivitySidebar() {
  const selectedDate = useCalendarStore((state) => state.selectedDate);
  const openActivity = useCalendarStore((state) => state.openActivity);
  const now = useNow();

  const { data: activities = [], isPending, isError, error, refetch } = useActivitiesForDate(selectedDate);
  const toggleActivity = useToggleActivity();
  const deleteActivity = useDeleteActivity();

  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Activity | null>(null);

  const groups = useMemo(() => groupActivitiesByPeriod(activities), [activities]);
  const completedCount = activities.filter((a) => a.completed).length;
  const dateLabel = format(selectedDate, "EEEE, d 'de' MMMM", { locale: ptBR });

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div>
          <h2 className="text-base font-semibold capitalize text-foreground">{dateLabel}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {activities.length === 0 ? 'Nenhuma atividade' : `${completedCount}/${activities.length} concluídas`}
          </p>
        </div>
        <Button type="button" size="sm" onClick={() => setCreateOpen(true)} aria-label="Nova atividade">
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Nova</span>
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {isPending ? (
          <PageLoading />
        ) : isError && activities.length === 0 ? (
          <QueryError error={error} onRetry={() => refetch()} />
        ) : activities.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-muted-foreground">
            <CalendarDays className="h-8 w-8" aria-hidden="true" />
            <p className="text-sm">Nenhuma atividade para este dia.</p>
            <Button type="button" variant="ghost" size="sm" onClick={() => setCreateOpen(true)} className="mt-2 text-xs">
              <Plus className="h-3.5 w-3.5" />
              Criar atividade
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {PERIOD_ORDER.filter((period) => groups[period].length > 0).map((period) => {
              const { label, icon: PeriodIcon } = PERIOD_CONFIG[period];
              return (
                <section key={period} aria-label={label}>
                  <div className="mb-2 flex items-center gap-2 text-muted-foreground">
                    <PeriodIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="text-xs font-medium uppercase">{label}</span>
                    <div className="h-px flex-1 bg-border" />
                  </div>
                  <ul className="flex flex-col gap-2">
                    {groups[period].map((activity) => (
                      <ActivityRow
                        key={`${activity.id}-${activity.instanceDate}`}
                        activity={activity}
                        overdue={isActivityOverdue(activity, now)}
                        onToggle={(a) => toggleActivity.mutate({ id: a.id, date: a.instanceDate })}
                        onOpen={(a) => openActivity(a.id)}
                        onDelete={setDeleteTarget}
                      />
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </div>

      <CreateActivityDialog open={createOpen} onOpenChange={setCreateOpen} />

      <ConfirmDeleteDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={deleteTarget?.title ?? ''}
        description={
          deleteTarget && deleteTarget.recurrence !== 'none'
            ? `"${deleteTarget.title}" se repete: todas as ocorrências serão excluídas. Esta ação não pode ser desfeita.`
            : undefined
        }
        onConfirm={async () => {
          if (deleteTarget) await deleteActivity.mutateAsync(deleteTarget.id);
        }}
      />
    </div>
  );
}

