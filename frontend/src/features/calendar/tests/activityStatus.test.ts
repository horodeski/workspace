import { groupActivitiesByPeriod, getTimePeriod, isActivityOverdue } from '../utils/activityStatus';
import type { Activity } from '../types/calendar.types';

function makeActivity(overrides: Partial<Activity> = {}): Activity {
  return {
    id: 'a1',
    title: 'Task',
    description: '',
    date: '2026-03-10',
    instanceDate: '2026-03-10',
    isRecurrenceInstance: false,
    completed: false,
    startTime: null,
    duration: null,
    recurrence: 'none',
    priority: null,
    attachments: [],
    createdAt: '2026-03-01T00:00:00.000Z',
    updatedAt: '2026-03-01T00:00:00.000Z',
    ...overrides,
  };
}

const NOW = new Date(2026, 2, 10, 15, 0, 0); // 10 Mar 2026, 15:00 local

describe('isActivityOverdue', () => {
  it('is overdue when the occurrence day is in the past', () => {
    expect(isActivityOverdue(makeActivity({ date: '2026-03-09', instanceDate: '2026-03-09' }), NOW)).toBe(true);
  });

  it('is never overdue once completed', () => {
    expect(isActivityOverdue(makeActivity({ instanceDate: '2026-03-01', completed: true }), NOW)).toBe(false);
  });

  it('is not overdue for later days', () => {
    expect(isActivityOverdue(makeActivity({ instanceDate: '2026-03-11' }), NOW)).toBe(false);
  });

  it('judges a recurring activity by today\'s occurrence, not by the day the series started', () => {
    // Series started long ago; today's untouched occurrence has no scheduled window that ended.
    const daily = makeActivity({ date: '2026-01-05', instanceDate: '2026-03-10', recurrence: 'daily', isRecurrenceInstance: true });
    expect(isActivityOverdue(daily, NOW)).toBe(false);
  });

  it('is overdue today only after the scheduled window (start + duration) has ended', () => {
    const ended = makeActivity({ startTime: '13:00', duration: 60 }); // ended 14:00
    const running = makeActivity({ startTime: '14:30', duration: 60 }); // ends 15:30
    expect(isActivityOverdue(ended, NOW)).toBe(true);
    expect(isActivityOverdue(running, NOW)).toBe(false);
  });

  it('is not overdue today without a duration', () => {
    expect(isActivityOverdue(makeActivity({ startTime: '08:00' }), NOW)).toBe(false);
  });
});

describe('getTimePeriod', () => {
  it.each([
    [null, 'no-time'],
    ['08:00', 'morning'],
    ['11:59', 'morning'],
    ['12:00', 'afternoon'],
    ['17:59', 'afternoon'],
    ['18:00', 'evening'],
  ])('%s -> %s', (time, period) => {
    expect(getTimePeriod(time)).toBe(period);
  });
});

describe('groupActivitiesByPeriod', () => {
  it('groups by period and sorts by start time, then by creation for untimed items', () => {
    const late = makeActivity({ id: 'late', startTime: '10:30' });
    const early = makeActivity({ id: 'early', startTime: '08:00' });
    const evening = makeActivity({ id: 'evening', startTime: '19:00' });
    const noTimeB = makeActivity({ id: 'b', createdAt: '2026-03-02T00:00:00.000Z' });
    const noTimeA = makeActivity({ id: 'a', createdAt: '2026-03-01T00:00:00.000Z' });

    const groups = groupActivitiesByPeriod([late, noTimeB, evening, early, noTimeA]);

    expect(groups.morning.map((a) => a.id)).toEqual(['early', 'late']);
    expect(groups.afternoon).toEqual([]);
    expect(groups.evening.map((a) => a.id)).toEqual(['evening']);
    expect(groups['no-time'].map((a) => a.id)).toEqual(['a', 'b']);
  });
});
