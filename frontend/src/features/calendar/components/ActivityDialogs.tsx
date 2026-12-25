import { useCallback, useState } from 'react';
import { format, parse } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AttachmentsField, type AttachmentItem } from '@/components/AttachmentsField';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { getErrorMessage } from '@/lib/errors';
import { downloadAttachment } from '../api/activities';
import { ATTACHMENT_ACCEPT, ATTACHMENT_MAX_MB, DEFAULT_RECURRENCE } from '../constants';
import {
  useActivitiesForDate,
  useCreateActivity,
  useDeleteAttachment,
  useUpdateActivity,
  useUploadAttachment,
  dayKey,
} from '../hooks/useActivities';
import { useCalendarStore } from '../hooks/useCalendarStore';
import type { Activity, ActivityFormValues } from '../types/calendar.types';
import { ActivityForm } from './ActivityForm';

// ---------------------------------------------------------------------------
// Create
// ---------------------------------------------------------------------------

interface QueuedFile {
  id: string;
  file: File;
}

function CreateActivityForm({ onDone }: { onDone: () => void }) {
  const selectedDate = useCalendarStore((state) => state.selectedDate);
  const createActivity = useCreateActivity();
  // Files are uploaded right after the activity is created (they need its id).
  const [queued, setQueued] = useState<QueuedFile[]>([]);

  const defaultValues: ActivityFormValues = {
    title: '',
    description: '',
    date: dayKey(selectedDate),
    startTime: '',
    duration: null,
    recurrence: DEFAULT_RECURRENCE,
    priority: null,
  };

  const items: AttachmentItem[] = queued.map(({ id, file }) => ({
    id,
    name: file.name,
    size: file.size,
    mimeType: file.type,
  }));

  return (
    <ActivityForm
      defaultValues={defaultValues}
      submitLabel="Adicionar"
      isSubmitting={createActivity.isPending}
      onCancel={onDone}
      onSubmit={async (payload) => {
        try {
          await createActivity.mutateAsync({ payload, files: queued.map((q) => q.file) });
          onDone();
        } catch {
          // Stay open so nothing the user typed is lost; the error is shown as a toast.
        }
      }}
    >
      <AttachmentsField
        items={items}
        accept={ATTACHMENT_ACCEPT}
        maxSizeMb={ATTACHMENT_MAX_MB}
        onAddFiles={(files) =>
          setQueued((prev) => [...prev, ...files.map((file) => ({ id: crypto.randomUUID(), file }))])
        }
        onRemove={(id) => setQueued((prev) => prev.filter((q) => q.id !== id))}
      />
    </ActivityForm>
  );
}

export function CreateActivityDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const close = useCallback(() => onOpenChange(false), [onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Nova Atividade</DialogTitle>
          <DialogDescription>Adicione uma atividade ao dia selecionado.</DialogDescription>
        </DialogHeader>
        {/* Rendered only while open, so its state (queued files, form values) resets on close. */}
        <CreateActivityForm onDone={close} />
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Edit
// ---------------------------------------------------------------------------

function EditActivityForm({
  activity,
  onDone,
  onDirtyChange,
}: {
  activity: Activity;
  onDone: () => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const updateActivity = useUpdateActivity();
  const uploadAttachment = useUploadAttachment();
  const deleteAttachment = useDeleteAttachment();
  const [uploading, setUploading] = useState<QueuedFile[]>([]);
  const [removingIds, setRemovingIds] = useState<string[]>([]);
  const defaultValues: ActivityFormValues = {
    title: activity.title,
    description: activity.description,
    date: activity.date,
    startTime: activity.startTime ?? '',
    duration: activity.duration,
    recurrence: activity.recurrence,
    priority: activity.priority,
  };

  const items: AttachmentItem[] = [
    ...activity.attachments.map((attachment) => ({
      id: attachment.id,
      name: attachment.name,
      size: attachment.size,
      mimeType: attachment.mimeType,
      busy: removingIds.includes(attachment.id),
    })),
    ...uploading.map(({ id, file }) => ({ id, name: file.name, size: file.size, mimeType: file.type, busy: true })),
  ];

  async function handleAddFiles(files: File[]) {
    const entries = files.map((file) => ({ id: crypto.randomUUID(), file }));
    setUploading((prev) => [...prev, ...entries]);

    await Promise.allSettled(
      entries.map(async ({ id, file }) => {
        try {
          await uploadAttachment.mutateAsync({ activityId: activity.id, file });
        } finally {
          setUploading((prev) => prev.filter((entry) => entry.id !== id));
        }
      }),
    );
  }

  async function handleRemove(attachmentId: string) {
    setRemovingIds((prev) => [...prev, attachmentId]);
    try {
      await deleteAttachment.mutateAsync({ activityId: activity.id, attachmentId });
    } catch {
      // reported by the mutation cache
    } finally {
      setRemovingIds((prev) => prev.filter((id) => id !== attachmentId));
    }
  }

  async function handleDownload(item: AttachmentItem) {
    try {
      await downloadAttachment(item);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Não foi possível baixar o arquivo.'));
    }
  }

  return (
    <>
      <ActivityForm
        defaultValues={defaultValues}
        submitLabel="Salvar e fechar"
        isSubmitting={updateActivity.isPending}
        onDirtyChange={onDirtyChange}
        onSubmit={async (payload) => {
          try {
            await updateActivity.mutateAsync({ id: activity.id, payload });
            onDone();
          } catch {
            // Stay open so the edits aren't lost; the error is shown as a toast.
          }
        }}
      >
        <AttachmentsField
          items={items}
          accept={ATTACHMENT_ACCEPT}
          maxSizeMb={ATTACHMENT_MAX_MB}
          onAddFiles={handleAddFiles}
          onRemove={handleRemove}
          onDownload={handleDownload}
        />
      </ActivityForm>
    </>
  );
}

export function EditActivityDialog() {
  const selectedDate = useCalendarStore((state) => state.selectedDate);
  const editingId = useCalendarStore((state) => state.editingActivityId);
  const closeActivity = useCalendarStore((state) => state.closeActivity);
  const { data: activities } = useActivitiesForDate(selectedDate);
  const [dirty, setDirty] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const activity = editingId ? activities?.find((a) => a.id === editingId) : undefined;

  if (!activity) return null;

  function requestClose() {
    if (dirty) setConfirmDiscard(true);
    else closeActivity();
  }

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && requestClose()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Detalhes da Atividade</DialogTitle>
            <DialogDescription className="capitalize">
              {format(parse(activity.instanceDate, 'yyyy-MM-dd', new Date()), "EEEE, d 'de' MMMM", { locale: ptBR })}
            </DialogDescription>
          </DialogHeader>
          <EditActivityForm key={activity.id} activity={activity} onDone={closeActivity} onDirtyChange={setDirty} />
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title="Descartar alterações?"
        description="Você tem alterações não salvas nesta atividade."
        confirmLabel="Descartar"
        destructive
        onConfirm={closeActivity}
      />
    </>
  );
}
