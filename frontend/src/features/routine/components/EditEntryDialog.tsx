import { useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { AttachmentsField, type AttachmentItem } from '@/components/AttachmentsField';
import { Input } from '@/components/Input';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { getErrorMessage } from '@/lib/errors';
import { downloadEntryAttachment } from '../api/supportEntries';
import {
  useDeleteEntryAttachment,
  useUpdateEntry,
  useUploadEntryAttachment,
} from '../hooks/useSupportEntries';
import {
  SUPPORT_ATTACHMENT_ACCEPT,
  SUPPORT_ATTACHMENT_MAX_MB,
  supportEntrySchema,
  type SupportEntry,
  type SupportEntryFormData,
} from '../types/routine.types';

interface EditEntryDialogProps {
  entry: SupportEntry | null;
  onClose: () => void;
}

export function EditEntryDialog({ entry, onClose }: EditEntryDialogProps) {
  return (
    <Dialog open={entry !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar atividade</DialogTitle>
          <DialogDescription>Altere os dados da atividade de apoio.</DialogDescription>
        </DialogHeader>
        {/* Keyed by entry so the form starts fresh each time a different entry is opened. */}
        {entry && <EditEntryForm key={entry.id} entry={entry} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function EditEntryForm({ entry, onClose }: { entry: SupportEntry; onClose: () => void }) {
  const updateEntry = useUpdateEntry();
  const uploadAttachment = useUploadEntryAttachment();
  const deleteAttachment = useDeleteEntryAttachment();
  const [uploading, setUploading] = useState<{ id: string; file: File }[]>([]);
  const [removingIds, setRemovingIds] = useState<string[]>([]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SupportEntryFormData>({
    resolver: zodResolver(supportEntrySchema) as Resolver<SupportEntryFormData>,
    defaultValues: {
      date: entry.date,
      description: entry.description,
      duration: entry.duration,
      observation: entry.observation,
    },
  });

  const onSubmit = async (data: SupportEntryFormData) => {
    try {
      await updateEntry.mutateAsync({ id: entry.id, data });
      onClose();
    } catch {
      // Stay open so the edits aren't lost; the error is shown as a toast.
    }
  };

  const items: AttachmentItem[] = [
    ...entry.attachments.map((a) => ({
      id: a.id,
      name: a.name,
      size: a.size,
      mimeType: a.mimeType,
      busy: removingIds.includes(a.id),
    })),
    ...uploading.map(({ id, file }) => ({ id, name: file.name, size: file.size, mimeType: file.type, busy: true })),
  ];

  async function handleAddFiles(files: File[]) {
    const entries = files.map((file) => ({ id: crypto.randomUUID(), file }));
    setUploading((prev) => [...prev, ...entries]);
    await Promise.allSettled(
      entries.map(async ({ id, file }) => {
        try {
          await uploadAttachment.mutateAsync({ entryId: entry.id, file });
        } finally {
          setUploading((prev) => prev.filter((item) => item.id !== id));
        }
      }),
    );
  }

  async function handleRemove(attachmentId: string) {
    setRemovingIds((prev) => [...prev, attachmentId]);
    try {
      await deleteAttachment.mutateAsync({ entryId: entry.id, attachmentId });
    } catch {
      // reported by the mutation cache
    } finally {
      setRemovingIds((prev) => prev.filter((id) => id !== attachmentId));
    }
  }

  async function handleDownload(item: AttachmentItem) {
    try {
      await downloadEntryAttachment(entry.id, item);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Não foi possível baixar o arquivo.'));
    }
  }

  const isSaving = updateEntry.isPending;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-3">
      <Input {...register('date')} label="Data" placeholder="DD/MM" maxLength={5} error={errors.date?.message} disabled={isSaving} />
      <Input
        {...register('description')}
        label="Descrição"
        placeholder="Ex: Ajudei o Heitor a subir o ambiente"
        error={errors.description?.message}
        disabled={isSaving}
      />
      <Input
        {...register('duration')}
        label="Duração"
        placeholder="Ex: 2h"
        maxLength={20}
        error={errors.duration?.message}
        disabled={isSaving}
      />
      <Input
        {...register('observation')}
        label="Observação"
        placeholder="Ex: foto da ligação"
        error={errors.observation?.message}
        disabled={isSaving}
      />
      <AttachmentsField
        items={items}
        accept={SUPPORT_ATTACHMENT_ACCEPT}
        maxSizeMb={SUPPORT_ATTACHMENT_MAX_MB}
        disabled={isSaving}
        onAddFiles={handleAddFiles}
        onRemove={handleRemove}
        onDownload={handleDownload}
      />
      <DialogFooter className="mt-2">
        <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
          Cancelar
        </Button>
        <Button type="submit" isLoading={isSaving}>
          Salvar
        </Button>
      </DialogFooter>
    </form>
  );
}
