import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/design-system/components/ErrorState';
import { FilterBar } from '@/features/filters/FilterBar';
import { useReps } from '@/shared/api/hooks';
import { useDashboardQuery } from '@/shared/filters/useDashboardQuery';
import { RankPanel } from '@/features/rank/RankPanel';
import { RepsTable } from './RepsTable';

export function RepsPage() {
    const { t } = useTranslation();
    const query = useDashboardQuery();
    const reps = useReps(query.params, query.ready);

    return (
        <div className="flex flex-col gap-4">
            <div>
                <h1 className="text-xl font-semibold">{t('reps.title')}</h1>
                <p className="text-muted">{t('reps.subtitle')}</p>
            </div>
            <FilterBar query={query} />
            {reps.isError ? (
                <ErrorState error={reps.error} onRetry={() => reps.refetch()} />
            ) : (
                <>
                    <RankPanel dimension="rep" params={query.params} ready={query.ready} />
                    <RepsTable reps={reps.data} />
                </>
            )}
        </div>
    );
}
