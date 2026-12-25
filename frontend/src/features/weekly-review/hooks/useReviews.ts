import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createReview, fetchHistory, fetchReview, reviewKeys, unlockReview, updateReview, type WeekRange } from '../api/reviews';
import type { Review, ReviewFormData } from '../types/review.types';

const HISTORY_WEEKS = 12;

export function useReviewHistory(count = HISTORY_WEEKS) {
  return useQuery({
    queryKey: reviewKeys.history(count),
    queryFn: ({ signal }) => fetchHistory(count, signal),
  });
}

/** `data` is `null` when the week has no review yet. */
export function useReview(year: number, week: number) {
  return useQuery({
    queryKey: reviewKeys.week(year, week),
    queryFn: ({ signal }) => fetchReview(year, week, signal),
  });
}

/** Creates the review the first time, updates it afterwards. */
export function useSaveReview(week: WeekRange, existing: Review | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: ReviewFormData) => (existing ? updateReview(existing.id, data) : createReview(week, data)),
    onSuccess: (saved) => {
      queryClient.setQueryData(reviewKeys.week(week.year, week.weekNumber), saved);
      void queryClient.invalidateQueries({ queryKey: ['reviews', 'history'] });
    },
  });
}

export function useUnlockReview(year: number, week: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => unlockReview(id),
    onSuccess: (unlocked) => {
      queryClient.setQueryData(reviewKeys.week(year, week), unlocked);
      void queryClient.invalidateQueries({ queryKey: ['reviews', 'history'] });
    },
  });
}
