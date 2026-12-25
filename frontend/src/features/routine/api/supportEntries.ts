import { api, downloadFile } from '@/lib/api';
import type { SupportAttachment, SupportEntry, SupportEntryFormData } from '../types/routine.types';

export const supportKeys = {
  all: ['support-entries'] as const,
  list: ['support-entries', 'list'] as const,
  formattedText: ['support-entries', 'formatted-text'] as const,
};

export const fetchEntries = (signal?: AbortSignal) => api.get<SupportEntry[]>('/support-entries', { signal });

export const fetchFormattedText = async (signal?: AbortSignal) =>
  (await api.get<{ text: string }>('/support-entries/formatted-text', { signal })).text;

export const createEntry = (data: SupportEntryFormData) => api.post<{ id: string }>('/support-entries', data);

export const updateEntry = (id: string, data: SupportEntryFormData) => api.patch(`/support-entries/${id}`, data);

export const removeEntry = (id: string) => api.del(`/support-entries/${id}`);

export const clearEntries = () => api.post('/support-entries/clear');

export const uploadEntryAttachment = (entryId: string, file: File) =>
  api.upload<SupportAttachment>(`/support-entries/${entryId}/attachments`, file);

export const deleteEntryAttachment = (entryId: string, attachmentId: string) =>
  api.del(`/support-entries/${entryId}/attachments/${attachmentId}`);

export const downloadEntryAttachment = (entryId: string, attachment: Pick<SupportAttachment, 'id' | 'name'>) =>
  downloadFile(`/support-entries/${entryId}/attachments/${attachment.id}/download`, attachment.name);
