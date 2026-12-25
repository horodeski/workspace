import { ReactNode, useEffect } from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Input } from '@/components/Input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { RichTextEditor } from '@/components/rich-text/RichTextEditor';
import { activityFormSchema, type ActivityFormValues, type ActivityPayload } from '../../types/calendar.types';
import { DateField } from './DateField';
import { DurationField } from './DurationField';
import { PriorityField } from './PriorityField';
import { RecurrenceField } from './RecurrenceField';

interface ActivityFormProps {
  defaultValues: ActivityFormValues;
  submitLabel: string;
  isSubmitting: boolean;
  onSubmit: (payload: ActivityPayload) => void | Promise<void>;
  onCancel?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  /** Extra section rendered above the actions (attachments differ between create and edit). */
  children?: ReactNode;
}

function toPayload(values: ActivityFormValues): ActivityPayload {
  return { ...values, title: values.title.trim(), startTime: values.startTime || null };
}

export function ActivityForm({
  defaultValues,
  submitLabel,
  isSubmitting,
  onSubmit,
  onCancel,
  onDirtyChange,
  children,
}: ActivityFormProps) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<ActivityFormValues>({
    resolver: zodResolver(activityFormSchema) as Resolver<ActivityFormValues>,
    defaultValues,
  });

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  return (
    <form onSubmit={handleSubmit((values) => onSubmit(toPayload(values)))} noValidate>
      <fieldset disabled={isSubmitting} className="flex min-w-0 flex-col gap-4">
        <Input
          {...register('title')}
          label="Título"
          placeholder="Título da atividade..."
          error={errors.title?.message}
          autoFocus
        />

        <Controller
          control={control}
          name="date"
          render={({ field }) => <DateField date={field.value} onChange={field.onChange} />}
        />

        <div className="grid grid-cols-2 items-end gap-3">
          <Input {...register('startTime')} type="time" label="Início" />
          <Controller
            control={control}
            name="duration"
            render={({ field }) => <DurationField value={field.value} onChange={field.onChange} />}
          />
        </div>

        <Controller
          control={control}
          name="recurrence"
          render={({ field }) => <RecurrenceField value={field.value} onChange={field.onChange} />}
        />

        <Controller
          control={control}
          name="priority"
          render={({ field }) => <PriorityField value={field.value} onChange={field.onChange} />}
        />

        <div>
          <Label htmlFor="activity-notes" className="mb-2 block">
            Notas / Detalhes
          </Label>
          <Controller
            control={control}
            name="description"
            render={({ field }) => (
              <RichTextEditor
                id="activity-notes"
                value={field.value}
                onChange={field.onChange}
                placeholder="Adicione notas, detalhes, links..."
                features={['bold', 'italic', 'underline', 'heading', 'bulletList', 'orderedList']}
                disabled={isSubmitting}
                invalid={!!errors.description}
                contentClassName="min-h-[120px]"
              />
            )}
          />
          {errors.description && (
            <p role="alert" className="mt-1 text-xs text-destructive">
              {errors.description.message}
            </p>
          )}
        </div>

        {children}

        <div className="flex gap-2 pt-2">
          <Button type="submit" isLoading={isSubmitting} className="flex-1">
            {submitLabel}
          </Button>
          {onCancel && (
            <Button type="button" variant="ghost" onClick={onCancel}>
              Cancelar
            </Button>
          )}
        </div>
      </fieldset>
    </form>
  );
}
