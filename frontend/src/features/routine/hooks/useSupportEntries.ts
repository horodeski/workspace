import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  clearEntries,
  createEntry,
  deleteEntryAttachment,
  fetchEntries,
  fetchFormattedText,
  removeEntry,
  supportKeys,
  updateEntry,
  uploadEntryAttachment,
} from '../api/supportEntries';
import type { SupportEntryFormData } from '../types/routine.types';

export function useSupportEntries() {
  return useQuery({
    queryKey: supportKeys.list,
    queryFn: ({ signal }) => fetchEntries(signal),
  });
}

/** Server-formatted card text; refetched whenever entries or attachments change. */
export function useFormattedText(enabled: boolean) {
  return useQuery({
    queryKey: supportKeys.formattedText,
    queryFn: ({ signal }) => fetchFormattedText(signal),
    enabled,
  });
}

function useInvalidateEntries() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: supportKeys.all });
}

export function useAddEntry() {
  const invalidate = useInvalidateEntries();

  return useMutation({
    mutationFn: async ({ data, files }: { data: SupportEntryFormData; files: File[] }) => {
      const { id } = await createEntry(data);
      // The entry exists at this point; attachments are best-effort and reported individually.
      const results = await Promise.allSettled(files.map((file) => uploadEntryAttachment(id, file)));
      return files.filter((_, index) => results[index].status === 'rejected').map((file) => file.name);
    },
    onSuccess: (failed) => {
      if (failed.length > 0) toast.error(`Atividade registrada, mas não foi possível anexar: ${failed.join(', ')}`);
    },
    onSettled: invalidate,
  });
}

export function useUpdateEntry() {
  const invalidate = useInvalidateEntries();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: SupportEntryFormData }) => updateEntry(id, data),
    onSettled: invalidate,
  });
}

export function useRemoveEntry() {
  const invalidate = useInvalidateEntries();
  return useMutation({ mutationFn: (id: string) => removeEntry(id), onSettled: invalidate });
}

export function useClearEntries() {
  const invalidate = useInvalidateEntries();
  return useMutation({ mutationFn: clearEntries, onSettled: invalidate });
}

export function useUploadEntryAttachment() {
  const invalidate = useInvalidateEntries();
  return useMutation({
    mutationFn: ({ entryId, file }: { entryId: string; file: File }) => uploadEntryAttachment(entryId, file),
    onSettled: invalidate,
  });
}

export function useDeleteEntryAttachment() {
  const invalidate = useInvalidateEntries();
  return useMutation({
    mutationFn: ({ entryId, attachmentId }: { entryId: string; attachmentId: string }) =>
      deleteEntryAttachment(entryId, attachmentId),
    onSettled: invalidate,
  });
}
