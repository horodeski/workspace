import { api, downloadFile } from '@/lib/api';
import type { Activity, ActivityAttachment, ActivityDto, ActivityPayload } from '../types/calendar.types';

export const activityKeys = {
  all: ['activities'] as const,
  day: (date: string) => ['activities', 'day', date] as const,
  range: (start: string, end: string) => ['activities', 'range', start, end] as const,
};

export function toActivity(dto: ActivityDto): Activity {
  const { completedOnDate, attachments, ...rest } = dto;
  return { ...rest, completed: completedOnDate, attachments: attachments ?? [] };
}

export async function fetchActivitiesForDate(date: string, signal?: AbortSignal): Promise<Activity[]> {
  const dtos = await api.get<ActivityDto[]>(`/activities?date=${date}`, { signal });
  return dtos.map(toActivity);
}

export async function fetchActivitiesForRange(start: string, end: string, signal?: AbortSignal): Promise<Activity[]> {
  const dtos = await api.get<ActivityDto[]>(`/activities?startDate=${start}&endDate=${end}`, { signal });
  return dtos.map(toActivity);
}

export const createActivity = (payload: ActivityPayload) => api.post<{ id: string }>('/activities', payload);

export const updateActivity = (id: string, payload: ActivityPayload) => api.put(`/activities/${id}`, payload);

export const deleteActivity = (id: string) => api.del(`/activities/${id}`);

/** Toggles completion of one occurrence (`date` = the occurrence's day). */
export const toggleActivity = (id: string, date: string) => api.patch(`/activities/${id}/toggle`, { date });

export const uploadAttachment = (activityId: string, file: File) =>
  api.upload<ActivityAttachment>(`/activities/${activityId}/attachments`, file);

export const deleteAttachment = (activityId: string, attachmentId: string) =>
  api.del(`/activities/${activityId}/attachments/${attachmentId}`);

export const downloadAttachment = (attachment: Pick<ActivityAttachment, 'id' | 'name'>) =>
  downloadFile(`/attachments/${attachment.id}/download`, attachment.name);
