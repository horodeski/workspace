import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addDays, format, startOfMonth, startOfWeek } from 'date-fns';
import { toast } from 'sonner';
import {
  activityKeys,
  createActivity,
  deleteActivity,
  deleteAttachment,
  fetchActivitiesForDate,
  fetchActivitiesForRange,
  toggleActivity,
  updateActivity,
  uploadAttachment,
} from '../api/activities';
import type { Activity, ActivityPayload } from '../types/calendar.types';

const DAY_FORMAT = 'yyyy-MM-dd';
export const dayKey = (date: Date) => format(date, DAY_FORMAT);

/** The 6-week (42-day) window the month grid renders, Monday-first. */
export function getMonthGridRange(month: Date) {
  const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
  return { start, end: addDays(start, 41) };
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export function useActivitiesForDate(date: Date) {
  const queryClient = useQueryClient();
  const key = dayKey(date);

  return useQuery<Activity[]>({
    queryKey: activityKeys.day(key),
    queryFn: ({ signal }) => fetchActivitiesForDate(key, signal),
    // Show the day instantly from the month grid while the exact query loads.
    placeholderData: () => {
      for (const [, data] of queryClient.getQueriesData<Activity[]>({ queryKey: ['activities', 'range'] })) {
        if (data) return data.filter((activity) => activity.instanceDate === key);
      }
      return undefined;
    },
  });
}

export function useActivitiesForMonth(month: Date) {
  const { start, end } = getMonthGridRange(month);
  const startKey = format(start, DAY_FORMAT);
  const endKey = format(end, DAY_FORMAT);

  return useQuery({
    queryKey: activityKeys.range(startKey, endKey),
    queryFn: ({ signal }) => fetchActivitiesForRange(startKey, endKey, signal),
  });
}

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

export interface CreateActivityInput {
  payload: ActivityPayload;
  files: File[];
}

export function useCreateActivity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ payload, files }: CreateActivityInput) => {
      const { id } = await createActivity(payload);
      // The activity exists at this point; attachments are best-effort and reported individually.
      const results = await Promise.allSettled(files.map((file) => uploadAttachment(id, file)));
      const failed = files.filter((_, index) => results[index].status === 'rejected').map((file) => file.name);
      return { id, failed };
    },
    onSuccess: ({ failed }) => {
      if (failed.length > 0) toast.error(`Atividade criada, mas não foi possível anexar: ${failed.join(', ')}`);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: activityKeys.all }),
  });
}

export function useUpdateActivity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ActivityPayload }) => updateActivity(id, payload),
    onSettled: () => queryClient.invalidateQueries({ queryKey: activityKeys.all }),
  });
}

export function useDeleteActivity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteActivity(id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: activityKeys.all }),
  });
}

/** Optimistic: flips `completed` in every cached list that contains this occurrence. */
export function useToggleActivity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, date }: { id: string; date: string }) => toggleActivity(id, date),
    onMutate: async ({ id, date }) => {
      await queryClient.cancelQueries({ queryKey: activityKeys.all });
      const snapshots = queryClient.getQueriesData<Activity[]>({ queryKey: activityKeys.all });

      queryClient.setQueriesData<Activity[]>({ queryKey: activityKeys.all }, (activities) =>
        activities?.map((a) => (a.id === id && a.instanceDate === date ? { ...a, completed: !a.completed } : a)),
      );

      return { snapshots };
    },
    onError: (_error, _variables, context) => {
      context?.snapshots.forEach(([key, data]) => queryClient.setQueryData(key, data));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: activityKeys.all }),
  });
}

export function useUploadAttachment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ activityId, file }: { activityId: string; file: File }) => uploadAttachment(activityId, file),
    onSettled: () => queryClient.invalidateQueries({ queryKey: activityKeys.all }),
  });
}

export function useDeleteAttachment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ activityId, attachmentId }: { activityId: string; attachmentId: string }) =>
      deleteAttachment(activityId, attachmentId),
    onSettled: () => queryClient.invalidateQueries({ queryKey: activityKeys.all }),
  });
}
