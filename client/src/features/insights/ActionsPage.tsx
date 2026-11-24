import { CheckCircle2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { Skeleton } from '@/design-system/components/Skeleton';
import { FilterBar } from '@/features/filters/FilterBar';
import { useInsights } from '@/shared/api/hooks';
import { useDashboardQuery } from '@/shared/filters/useDashboardQuery';
import { InsightCard } from './InsightCard';

/** Everything that needs attention, most urgent first, each with the rupees at stake and a next step. */
export function ActionsPage() {
    const { t } = useTranslation();
    const query = useDashboardQuery();
    const insights = useInsights(query.params, 30, query.ready);
    const items = insights.data?.items;
    return (
        <div className="flex flex-col gap-4">
            <div>
                <h1 className="text-xl font-semibold">{t('actions.title')}</h1>
                <p className="text-muted">{t('actions.subtitle')}</p>
            </div>
            <FilterBar query={query} />

            {insights.isError ? (
                <ErrorState error={insights.error} onRetry={() => insights.refetch()} />
            ) : !items ? (
                <div className="grid gap-3 lg:grid-cols-2">
                    {Array.from({ length: 4 }, (_, i) => (
                        <Skeleton key={i} className="h-36 w-full" />
                    ))}
                </div>
            ) : items.length === 0 ? (
                <EmptyState icon={CheckCircle2} title={t('actions.empty')} />
            ) : (
                <>
                    <p className="text-sm font-medium">
                        {t('actions.summary', { count: items.length })}
                    </p>
                    <div className="grid gap-3 lg:grid-cols-2">
                        {items.map((i) => (
                            <InsightCard key={i.id} insight={i} />
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
