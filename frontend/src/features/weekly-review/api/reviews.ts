import { ApiError, api } from '@/lib/api';
import type { Review, ReviewFormData, WeekHistoryItem } from '../types/review.types';

export const reviewKeys = {
  all: ['reviews'] as const,
  history: (count: number) => ['reviews', 'history', count] as const,
  week: (year: number, week: number) => ['reviews', 'week', year, week] as const,
};

export const fetchHistory = (count: number, signal?: AbortSignal) =>
  api.get<WeekHistoryItem[]>(`/reviews/history?count=${count}`, { signal });

/** Resolves to `null` when the week has no review yet (404 is an expected state, not an error). */
export async function fetchReview(year: number, week: number, signal?: AbortSignal): Promise<Review | null> {
  try {
    return await api.get<Review>(`/reviews/${year}/${week}`, { signal });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export interface WeekRange {
  weekNumber: number;
  year: number;
  /** YYYY-MM-DD (the backend rejects full ISO datetimes). */
  startDate: string;
  endDate: string;
}

export const createReview = (week: WeekRange, data: ReviewFormData) =>
  api.post<Review>('/reviews', { ...week, ...data });

export const updateReview = (id: string, data: ReviewFormData) => api.put<Review>(`/reviews/${id}`, data);

export const unlockReview = (id: string) => api.post<Review>(`/reviews/${id}/unlock`);
