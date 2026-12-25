import { useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AttachmentsField, type AttachmentItem } from '@/components/AttachmentsField';
import { Input } from '@/components/Input';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useAddEntry } from '../hooks/useSupportEntries';
import {
  SUPPORT_ATTACHMENT_ACCEPT,
  SUPPORT_ATTACHMENT_MAX_MB,
  supportEntrySchema,
  type SupportEntryFormData,
} from '../types/routine.types';

const todayDDMM = () => new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

const emptyValues = (): SupportEntryFormData => ({ date: todayDDMM(), description: '', duration: '', observation: '' });

interface QueuedFile {
  id: string;
  file: File;
}

export function SupportEntryForm() {
  const addEntry = useAddEntry();
  const [queued, setQueued] = useState<QueuedFile[]>([]);
  const {
    register,
    handleSubmit,
    reset,
    setFocus,
    formState: { errors },
  } = useForm<SupportEntryFormData>({
    resolver: zodResolver(supportEntrySchema) as Resolver<SupportEntryFormData>,
    defaultValues: emptyValues(),
  });

  const onSubmit = async (data: SupportEntryFormData) => {
    try {
      await addEntry.mutateAsync({ data, files: queued.map((q) => q.file) });
      reset(emptyValues());
      setQueued([]);
      setFocus('description');
    } catch {
      // Keep what was typed; the error is shown as a toast.
    }
  };

  const items: AttachmentItem[] = queued.map(({ id, file }) => ({
    id,
    name: file.name,
    size: file.size,
    mimeType: file.type,
  }));
  const isSaving = addEntry.isPending;

  return (
    <Card>
      <CardContent className="space-y-4 p-4 pt-4">
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="grid items-start gap-3 sm:grid-cols-[90px_1fr_100px_1fr_auto]"
        >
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
          {/* Offset by the height of an input label so the button lines up with the fields. */}
          <Button type="submit" size="sm" isLoading={isSaving} className="sm:mt-[1.625rem]">
            Adicionar
          </Button>
        </form>

        <AttachmentsField
          items={items}
          accept={SUPPORT_ATTACHMENT_ACCEPT}
          maxSizeMb={SUPPORT_ATTACHMENT_MAX_MB}
          disabled={isSaving}
          onAddFiles={(files) =>
            setQueued((prev) => [...prev, ...files.map((file) => ({ id: crypto.randomUUID(), file }))])
          }
          onRemove={(id) => setQueued((prev) => prev.filter((q) => q.id !== id))}
        />
      </CardContent>
    </Card>
  );
}
