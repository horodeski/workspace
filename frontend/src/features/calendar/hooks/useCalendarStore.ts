import { create } from 'zustand';
import { addMonths, startOfDay } from 'date-fns';

/**
 * UI-only state for the calendar page. Server data (activities) lives in
 * TanStack Query — see `useActivities.ts`.
 */
interface CalendarState {
  selectedDate: Date;
  /** Activity open in the edit dialog, if any. */
  editingActivityId: string | null;
  setSelectedDate: (date: Date) => void;
  goToToday: () => void;
  shiftMonth: (delta: number) => void;
  openActivity: (id: string) => void;
  closeActivity: () => void;
}

export const useCalendarStore = create<CalendarState>()((set) => ({
  selectedDate: startOfDay(new Date()),
  editingActivityId: null,

  setSelectedDate: (date) => set({ selectedDate: startOfDay(date) }),
  goToToday: () => set({ selectedDate: startOfDay(new Date()) }),
  shiftMonth: (delta) => set((state) => ({ selectedDate: addMonths(state.selectedDate, delta) })),

  openActivity: (id) => set({ editingActivityId: id }),
  closeActivity: () => set({ editingActivityId: null }),
}));
