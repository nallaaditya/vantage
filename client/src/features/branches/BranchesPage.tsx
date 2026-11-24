import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/design-system/components/ErrorState';
import { FilterBar } from '@/features/filters/FilterBar';
import { RankPanel } from '@/features/rank/RankPanel';
import { BranchLeague } from '@/features/overview/BranchLeague';
import { useOverview } from '@/shared/api/hooks';
import { useDashboardQuery } from '@/shared/filters/useDashboardQuery';

export function BranchesPage() {
    const { t } = useTranslation();
    const query = useDashboardQuery();
    const overview = useOverview(query.params, query.ready);

    return (
        <div className="flex flex-col gap-4">
            <div>
                <h1 className="text-xl font-semibold">{t('branches.title')}</h1>
                <p className="text-muted">{t('branches.subtitle')}</p>
            </div>
            <FilterBar query={query} />
            {overview.isError ? (
                <ErrorState error={overview.error} onRetry={() => overview.refetch()} />
            ) : (
                <>
                    <RankPanel dimension="branch" params={query.params} ready={query.ready} />
                    <BranchLeague
                        branches={overview.data?.branches}
                        groupConversion={overview.data?.kpis.conversion.value ?? null}
                    />
                </>
            )}
        </div>
    );
}
