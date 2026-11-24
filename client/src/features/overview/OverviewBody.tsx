import { ArrowRight, Sparkles } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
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
import { useInsights, useOverview, useReports } from '@/shared/api/hooks';
import { formatDate } from '@/shared/format';
import { filtersToSearch } from '@/shared/filters/filters';
import { useDashboardLayout } from '@/shared/settings/layout';
import { formatParams } from '@/shared/labels';
import type { useDashboardQuery } from '@/shared/filters/useDashboardQuery';
import { KpiStrip } from './KpiStrip';
import { ReportWidget } from '@/features/reports/ReportWidget';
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

    const reports = useReports().data?.items.filter((r) => r.showOnDashboard) ?? [];
    const layout = useDashboardLayout(
        reports.map((r) => ({ id: `report:${r.id}`, visible: true, width: 'half' as const })),
    ).widgets;
    const parts: Record<string, ReactNode> = {
        headline: <HeadlineCard data={data} />,
        pace: data?.pacing ? <PacingCard pacing={data.pacing} month={data.range.from} /> : null,
        kpis: (
            <div className="flex flex-col gap-2">
                <KpiStrip overview={data} />
                {data && !!data.kpis.leads.previous && (
                    <p className="text-xs text-muted">
                        {t('overview.comparing', {
                            from: formatDate(data.previousRange.from),
                            to: formatDate(data.previousRange.to),
                        })}
                    </p>
                )}
            </div>
        ),
        chart: (
            <ChartCard
                title={t('overview.cumulative')}
                subtitle={t('overview.cumulativeSub')}
                option={option}
                ariaLabel={t('overview.cumulative')}
            />
        ),
        actions: (
            <ActionPreview
                insights={insights.data?.items}
                loading={insights.isPending}
                search={`?${filtersToSearch(query.filters)}`}
            />
        ),
        drivers: <DriversCard drivers={data?.drivers ?? null} />,
        leaks: data ? <LeaksCard leaks={data.leaks} /> : <Skeleton className="h-64 w-full" />,
        heatmap: showLeague ? <BranchHeatmap overview={data} /> : null,
        briefing: <BriefingCard branchId={scope.branchId} repId={scope.repId} />,
        ...Object.fromEntries(
            reports.map((r) => [`report:${r.id}`, <ReportWidget key={r.id} report={r} />]),
        ),
    };

    return (
        <div className="flex flex-col gap-4">
            <FilterBar query={query} hideBranch={hideBranchFilter} />

            {overview.isError ? (
                <ErrorState error={overview.error} onRetry={() => overview.refetch()} />
            ) : (
                <div className="grid gap-4 xl:grid-cols-2">
                    {layout
                        .filter((w) => w.visible && parts[w.id])
                        .map((w) => (
                            <div
                                key={w.id}
                                className={`min-w-0 ${w.width === 'full' ? 'xl:col-span-2' : ''}`}
                            >
                                {parts[w.id]}
                            </div>
                        ))}
                </div>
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
