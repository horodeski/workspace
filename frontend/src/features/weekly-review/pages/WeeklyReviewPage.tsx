import { QueryError } from '@/components/QueryError';
import { PageLoading } from '@/components/Spinner';
import { useNow } from '@/hooks/useNow';
import { CurrentWeekCard } from '../components/CurrentWeekCard';
import { EmptyState } from '../components/EmptyState';
import { HistoryList } from '../components/HistoryList';
import { useReviewHistory } from '../hooks/useReviews';
import { getISOWeekData } from '../services/weekCalculation';

export function WeeklyReviewPage() {
  const { data: recentWeeks, isPending, isError, error, refetch } = useReviewHistory();
  // Re-evaluated every minute so "current week" rolls over on Monday without a reload.
  const { weekNumber, year } = getISOWeekData(useNow());

  const container = 'mx-auto w-full px-4 sm:max-w-[640px] lg:max-w-[720px]';

  if (isPending) return <PageLoading className={container} />;
  if (isError) return <QueryError error={error} onRetry={() => refetch()} className={container} />;

  if (recentWeeks.length === 0) {
    return (
      <div className={container}>
        <EmptyState />
      </div>
    );
  }

  const currentWeek = recentWeeks.find((w) => w.weekNumber === weekNumber && w.year === year);

  return (
    <div className={container}>
      <h1 className="mb-6 text-lg font-semibold text-foreground">Weekly Review</h1>

      {currentWeek?.hasReview && (
        <div className="mb-6">
          <CurrentWeekCard weekNumber={currentWeek.weekNumber} year={currentWeek.year} isLocked={currentWeek.isLocked} />
        </div>
      )}

      <HistoryList items={recentWeeks} currentWeek={weekNumber} currentYear={year} />
    </div>
  );
}
