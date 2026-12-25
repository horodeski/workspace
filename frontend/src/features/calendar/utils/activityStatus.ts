import { isBefore, isSameDay, parse } from 'date-fns';
import type { Activity } from '../types/calendar.types';

export type TimePeriod = 'morning' | 'afternoon' | 'evening' | 'no-time';

export const PERIOD_ORDER: TimePeriod[] = ['morning', 'afternoon', 'evening', 'no-time'];

export function getTimePeriod(startTime: string | null): TimePeriod {
  if (!startTime) return 'no-time';
  const hour = parseInt(startTime.split(':')[0], 10);
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

export function groupActivitiesByPeriod(activities: Activity[]): Record<TimePeriod, Activity[]> {
  const groups: Record<TimePeriod, Activity[]> = { morning: [], afternoon: [], evening: [], 'no-time': [] };

  for (const activity of activities) {
    groups[getTimePeriod(activity.startTime)].push(activity);
  }

  for (const period of PERIOD_ORDER) {
    groups[period].sort((a, b) =>
      a.startTime && b.startTime ? a.startTime.localeCompare(b.startTime) : a.createdAt.localeCompare(b.createdAt),
    );
  }

  return groups;
}

/**
 * An occurrence is overdue when its day is in the past, or when it is today and
 * its scheduled window (start + duration) has already ended.
 * Uses `instanceDate`: `date` is where a recurring series starts, not this occurrence.
 */
export function isActivityOverdue(activity: Activity, now: Date = new Date()): boolean {
  if (activity.completed) return false;

  const day = parse(activity.instanceDate, 'yyyy-MM-dd', now);
  if (isSameDay(day, now)) {
    if (!activity.startTime || !activity.duration) return false;
    const [hours, minutes] = activity.startTime.split(':').map(Number);
    const end = new Date(now);
    end.setHours(hours, minutes + activity.duration, 0, 0);
    return isBefore(end, now);
  }
  return isBefore(day, now);
}
