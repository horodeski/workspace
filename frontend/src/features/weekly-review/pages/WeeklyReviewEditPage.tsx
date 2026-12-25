import { useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { addDays, format, startOfISOWeek } from 'date-fns';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { QueryError } from '@/components/QueryError';
import { PageLoading } from '@/components/Spinner';
import { getErrorMessage } from '@/lib/errors';
import type { WeekRange } from '../api/reviews';
import { LockedBanner } from '../components/LockedBanner';
import { ReflectionField } from '../components/ReflectionField';
import { ReviewHeader } from '../components/ReviewHeader';
import { SaveButton } from '../components/SaveButton';
import { useReview, useSaveReview, useUnlockReview } from '../hooks/useReviews';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { formatWeekRange, getISOWeekData } from '../services/weekCalculation';
import { reviewFormSchema, type Review, type ReviewFormData } from '../types/review.types';

const REFLECTION_FIELDS = [
  { name: 'learning', emoji: '💡', label: 'Aprendizados', placeholder: 'O que você aprendeu esta semana?' },
  { name: 'decisions', emoji: '⚖️', label: 'Decisões', placeholder: 'Qual decisão exigiu mais análise?' },
  {
    name: 'resolvedProblems',
    emoji: '🧹',
    label: 'Problemas resolvidos',
    placeholder: 'Que problema você conseguiu eliminar ou reduzir?',
  },
  {
    name: 'timeWaste',
    emoji: '⏳',
    label: 'Tempo',
    placeholder: 'Em que atividade você investiu tempo que poderia ter sido melhor aproveitado?',
  },
  { name: 'nextWeekFocus', emoji: '🎯', label: 'Próxima semana', placeholder: 'Qual será seu principal foco na próxima semana?' },
] as const;

/** A date inside the given ISO week (January 4th is always in ISO week 1). */
function dateFromISOWeek(year: number, week: number): Date {
  return addDays(startOfISOWeek(new Date(year, 0, 4)), (week - 1) * 7);
}

function parseWeekParams(year?: string, week?: string): { year: number; week: number } | null {
  const y = Number(year);
  const w = Number(week);
  if (!Number.isInteger(y) || !Number.isInteger(w) || y < 1000 || y > 9999 || w < 1 || w > 53) return null;
  return { year: y, week: w };
}

export function WeeklyReviewEditPage() {
  const params = useParams<{ year: string; week: string }>();
  const parsed = parseWeekParams(params.year, params.week);

  if (!parsed) return <Navigate to="/weekly-review" replace />;

  // Keyed so navigating between weeks never carries state (or a locked flag) over.
  return <WeekReview key={`${parsed.year}-${parsed.week}`} year={parsed.year} week={parsed.week} />;
}

function WeekReview({ year, week }: { year: number; week: number }) {
  const { data: review, isPending, isError, error, refetch } = useReview(year, week);

  if (isPending) return <PageLoading label="Carregando revisão..." />;
  if (isError) return <QueryError error={error} onRetry={() => refetch()} />;

  return <ReviewForm year={year} week={week} review={review} />;
}

const EMPTY_VALUES: ReviewFormData = {
  learning: '',
  decisions: '',
  resolvedProblems: '',
  timeWaste: '',
  nextWeekFocus: '',
};

function toFormValues(review: Review | null): ReviewFormData {
  if (!review) return EMPTY_VALUES;
  return {
    learning: review.learning || '',
    decisions: review.decisions || '',
    resolvedProblems: review.resolvedProblems || '',
    timeWaste: review.timeWaste || '',
    nextWeekFocus: review.nextWeekFocus || '',
  };
}

function ReviewForm({ year, week, review }: { year: number; week: number; review: Review | null }) {
  const weekData = getISOWeekData(dateFromISOWeek(year, week));
  const range: WeekRange = {
    weekNumber: week,
    year,
    startDate: format(weekData.startDate, 'yyyy-MM-dd'),
    endDate: format(weekData.endDate, 'yyyy-MM-dd'),
  };

  const saveReview = useSaveReview(range, review);
  const unlockReview = useUnlockReview(year, week);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [saveError, setSaveError] = useState<string | undefined>();

  // The lock is server state: a new review starts unlocked; saving locks it.
  const isLocked = review?.isLocked ?? false;

  const form = useForm<ReviewFormData>({
    resolver: zodResolver(reviewFormSchema) as Resolver<ReviewFormData>,
    defaultValues: toFormValues(review),
    mode: 'onChange',
  });

  const guard = useUnsavedChangesGuard(form.formState.isDirty && !isLocked);

  async function handleSave(data: ReviewFormData) {
    setSaveError(undefined);
    setShowConfirmation(false);
    try {
      await saveReview.mutateAsync(data);
      form.reset(data); // saved values become the new baseline (clears "dirty")
      setShowConfirmation(true);
    } catch (err) {
      setSaveError(getErrorMessage(err, 'Não foi possível salvar a revisão. Tente novamente.'));
    }
  }

  async function handleUnlock() {
    if (!review) return;
    setShowConfirmation(false);
    try {
      await unlockReview.mutateAsync(review.id);
    } catch (err) {
      setSaveError(getErrorMessage(err, 'Não foi possível desbloquear a revisão.'));
    }
  }

  return (
    <div className="mx-auto w-full px-4 py-6 sm:max-w-[640px] lg:max-w-[720px]">
      <ReviewHeader weekNumber={week} dateRange={formatWeekRange(weekData.startDate, weekData.endDate)} />

      {isLocked && <LockedBanner onUnlock={handleUnlock} isUnlocking={unlockReview.isPending} />}

      <p className="mb-6 mt-4 text-sm text-muted-foreground">Reserve 5 minutos para refletir sobre sua semana.</p>

      <form onSubmit={form.handleSubmit(handleSave)} noValidate className="space-y-6">
        {REFLECTION_FIELDS.map((field) => (
          <Controller
            key={field.name}
            name={field.name}
            control={form.control}
            render={({ field: controllerField, fieldState }) => (
              <ReflectionField
                id={`reflection-${field.name}`}
                emoji={field.emoji}
                label={field.label}
                placeholder={field.placeholder}
                value={controllerField.value}
                onChange={controllerField.onChange}
                error={fieldState.error?.message}
                disabled={isLocked}
              />
            )}
          />
        ))}

        {!isLocked && (
          <SaveButton
            onSave={form.handleSubmit(handleSave)}
            isSaving={saveReview.isPending}
            showConfirmation={showConfirmation}
            error={saveError}
          />
        )}
        {isLocked && saveError && (
          <p className="text-sm text-destructive" role="alert">
            {saveError}
          </p>
        )}
      </form>

      <ConfirmDialog
        open={guard.isBlocked}
        onOpenChange={(open) => !open && guard.cancel()}
        title="Sair sem salvar?"
        description="Você tem alterações não salvas nesta revisão."
        confirmLabel="Sair sem salvar"
        cancelLabel="Continuar editando"
        destructive
        onConfirm={guard.proceed}
      />
    </div>
  );
}
