import { ArrowRight, Sparkles } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useChartTheme } from '@/design-system/charts/chartTheme';
import { ChartCard } from '@/design-system/charts/ChartCard';
import { Card, CardHeader } from '@/design-system/components/Card';
import { ErrorState } from '@/design-system/components/ErrorState';
import { Skeleton } from '@/design-system/components/Skeleton';
import { BriefingCard } from '@/features/ai/BriefingCard';
import { FilterBar } from '@/features/filters/FilterBar';
import { InsightCard } from '@/features/insights/InsightCard';
import { useInsights, useOverview } from '@/shared/api/hooks';
import { formatDate } from '@/shared/format';
import { filtersToSearch } from '@/shared/filters/filters';
import { formatParams } from '@/shared/labels';
import type { useDashboardQuery } from '@/shared/filters/useDashboardQuery';
import { KpiStrip } from './KpiStrip';
import { BranchHeatmap } from './BranchHeatmap';
import { cumulativeOption } from './cumulativeOption';
import { DriversCard } from './DriversCard';
import { LeaksCard } from './LeaksCard';
import { PacingCard } from './PacingCard';

type Query = ReturnType<typeof useDashboardQuery>;

interface OverviewBodyProps {
    query: Query;
    /** The branch league is for the whole group; branch and rep screens show other tables instead. */
    showLeague?: boolean;
    hideBranchFilter?: boolean;
    /** Who the AI summary is about; empty means the whole group */
    scope?: { branchId?: string; repId?: string };
}

/** KPIs, headline, trend, branch league and top actions for whatever scope the query describes. */
export function OverviewBody({
    query,
    showLeague = true,
    hideBranchFilter = false,
    scope = {},
}: OverviewBodyProps) {
    const { t } = useTranslation();
    const theme = useChartTheme();
    const overview = useOverview(query.params, query.ready);
    const insights = useInsights(query.params, 3, query.ready);
    const data = overview.data;

    const option = useMemo(
        () =>
            data
                ? cumulativeOption(theme, data.cumulative, {
                      revenue: t('overview.revenue'),
                      target: t('overview.target'),
                  })
                : null,
        [theme, data, t],
    );

    return (
        <div className="flex flex-col gap-4">
            <FilterBar query={query} hideBranch={hideBranchFilter} />

            {overview.isError ? (
                <ErrorState error={overview.error} onRetry={() => overview.refetch()} />
            ) : (
                <>
                    <HeadlineCard data={data} />
                    <PacingCard pacing={data?.pacing ?? null} />
                    <KpiStrip overview={data} />
                    {data && !!data.kpis.leads.previous && (
                        <p className="text-xs text-muted">
                            {t('overview.comparing', {
                                from: formatDate(data.previousRange.from),
                                to: formatDate(data.previousRange.to),
                            })}
                        </p>
                    )}
                    <div className="grid gap-4 xl:grid-cols-3">
                        <div className="xl:col-span-2">
                            <ChartCard
                                title={t('overview.cumulative')}
                                subtitle={t('overview.cumulativeSub')}
                                option={option}
                                ariaLabel={t('overview.cumulative')}
                            />
                        </div>
                        <ActionPreview
                            insights={insights.data?.items}
                            loading={insights.isPending}
                            search={`?${filtersToSearch(query.filters)}`}
                        />
                    </div>
                    <div className="grid gap-4 xl:grid-cols-2">
                        <DriversCard drivers={data?.drivers ?? null} />
                        {data ? (
                            <LeaksCard leaks={data.leaks} />
                        ) : (
                            <Skeleton className="h-64 w-full" />
                        )}
                    </div>
                    {showLeague && <BranchHeatmap overview={data} />}
                    <BriefingCard branchId={scope.branchId} repId={scope.repId} />
                </>
            )}
        </div>
    );
}

function HeadlineCard({ data }: { data: ReturnType<typeof useOverview>['data'] }) {
    const { t } = useTranslation();
    if (!data) return <Skeleton className="h-16 w-full" />;
    const { key, params } = data.headline;
    const urgent = key !== 'headline.onTrack';
    return (
        <div
            className={`flex items-start gap-3 rounded-md border p-4 ${
                urgent ? 'border-bad/40 bg-bad-soft' : 'border-good/40 bg-good-soft'
            }`}
        >
            <Sparkles size={20} aria-hidden className={urgent ? 'text-bad' : 'text-good'} />
            <p className="text-md font-medium">{t(key, formatParams(params))}</p>
        </div>
    );
}

function ActionPreview({
    insights,
    loading,
    search,
}: {
    insights: ReturnType<typeof useInsights>['data'] extends infer D
        ? D extends { items: infer I }
            ? I | undefined
            : never
        : never;
    loading: boolean;
    search: string;
}) {
    const { t } = useTranslation();
    return (
        <Card className="flex flex-col gap-3">
            <CardHeader
                title={t('overview.actions')}
                action={
                    <Link
                        to={`/actions${search}`}
                        className="inline-flex items-center gap-1 text-sm font-medium text-accent"
                    >
                        {t('overview.actionsAll')} <ArrowRight size={14} aria-hidden />
                    </Link>
                }
            />
            {loading && <Skeleton className="h-40 w-full" />}
            {insights?.length === 0 && (
                <p className="text-sm text-muted">{t('overview.noActions')}</p>
            )}
            {insights?.map((i) => (
                <InsightCard key={i.id} insight={i} compact />
            ))}
        </Card>
    );
}
