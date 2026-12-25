import { useMemo } from 'react';
import { addDays, format, isSameDay, isSameMonth, isToday } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { badgeVariants } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { getMonthGridRange, useActivitiesForMonth } from '../../hooks/useActivities';
import { useCalendarStore } from '../../hooks/useCalendarStore';
import type { Activity, PriorityType } from '../../types/calendar.types';

const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const MAX_CHIPS_PER_DAY = 2;

function chipVariant(priority: PriorityType | null, completed: boolean) {
  if (completed) return 'success';
  if (priority === 'urgent') return 'destructive';
  if (priority === 'high') return 'warning';
  if (priority === 'low') return 'default';
  return 'secondary';
}

export function CalendarMonth() {
  const selectedDate = useCalendarStore((state) => state.selectedDate);
  const setSelectedDate = useCalendarStore((state) => state.setSelectedDate);
  const { data: monthActivities = [] } = useActivitiesForMonth(selectedDate);

  const activitiesByDay = useMemo(() => {
    const map = new Map<string, Activity[]>();
    for (const activity of monthActivities) {
      const list = map.get(activity.instanceDate);
      if (list) list.push(activity);
      else map.set(activity.instanceDate, [activity]);
    }
    return map;
  }, [monthActivities]);

  // 42 cells (6 weeks × 7 days), Monday-first.
  const { start } = getMonthGridRange(selectedDate);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));

  return (
    <div className="flex h-full flex-col p-4">
      <div className="mb-2 grid grid-cols-7" aria-hidden="true">
        {WEEKDAYS.map((day) => (
          <div key={day} className="py-1 text-center text-xs font-medium text-muted-foreground">
            {day}
          </div>
        ))}
      </div>

      <div className="grid flex-1 grid-cols-7 gap-px">
        {cells.map((day) => {
          const key = format(day, 'yyyy-MM-dd');
          const dayActivities = activitiesByDay.get(key) ?? [];
          const isSelected = isSameDay(day, selectedDate);
          const today = isToday(day);

          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelectedDate(day)}
              aria-label={`${format(day, "d 'de' MMMM", { locale: ptBR })}${
                dayActivities.length > 0 ? `, ${dayActivities.length} atividade(s)` : ''
              }`}
              aria-pressed={isSelected}
              aria-current={today ? 'date' : undefined}
              className={cn(
                'flex min-h-[4rem] flex-col items-stretch overflow-hidden rounded border p-1 text-left transition-colors',
                'hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                !isSameMonth(day, selectedDate) && 'opacity-40',
                isSelected
                  ? 'border-info/70 bg-info/15 ring-1 ring-info/30'
                  : today
                    ? 'border-info/50 bg-info/10'
                    : 'border-border',
              )}
            >
              <span className={cn('text-sm', today ? 'font-bold text-info' : 'text-foreground')}>{format(day, 'd')}</span>

              {dayActivities.length > 0 && (
                <span className="mt-0.5 flex flex-col gap-0.5">
                  {dayActivities.slice(0, MAX_CHIPS_PER_DAY).map((activity) => (
                    <span
                      key={activity.id}
                      className={cn(
                        badgeVariants({ variant: chipVariant(activity.priority, activity.completed) }),
                        'block max-w-full truncate rounded px-1 py-0 text-[9px]',
                        activity.completed && 'line-through opacity-60',
                      )}
                    >
                      {activity.title}
                    </span>
                  ))}
                  {dayActivities.length > MAX_CHIPS_PER_DAY && (
                    <span className="pl-0.5 text-[10px] text-muted-foreground">
                      +{dayActivities.length - MAX_CHIPS_PER_DAY}
                    </span>
                  )}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
