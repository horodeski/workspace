import { addMonths, startOfDay } from 'date-fns';
import { useCalendarStore } from '../hooks/useCalendarStore';

beforeEach(() => {
  useCalendarStore.setState({ selectedDate: new Date(2026, 0, 31), editingActivityId: null });
});

describe('useCalendarStore', () => {
  it('shiftMonth moves by whole months (not days)', () => {
    useCalendarStore.getState().shiftMonth(1);
    expect(useCalendarStore.getState().selectedDate).toEqual(addMonths(new Date(2026, 0, 31), 1)); // 28 Feb

    useCalendarStore.getState().shiftMonth(-2);
    expect(useCalendarStore.getState().selectedDate.getMonth()).toBe(11); // December 2025
  });

  it('setSelectedDate normalises to the start of the day', () => {
    useCalendarStore.getState().setSelectedDate(new Date(2026, 4, 5, 17, 45));
    expect(useCalendarStore.getState().selectedDate).toEqual(new Date(2026, 4, 5));
  });

  it('goToToday selects today', () => {
    useCalendarStore.getState().goToToday();
    expect(useCalendarStore.getState().selectedDate).toEqual(startOfDay(new Date()));
  });

  it('opens and closes the edit dialog by activity id', () => {
    useCalendarStore.getState().openActivity('abc');
    expect(useCalendarStore.getState().editingActivityId).toBe('abc');
    useCalendarStore.getState().closeActivity();
    expect(useCalendarStore.getState().editingActivityId).toBeNull();
  });
});
