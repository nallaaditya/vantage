import { Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { useChartTheme } from '@/design-system/charts/chartTheme';
import { ChartCard } from '@/design-system/charts/ChartCard';
import { Card, CardHeader } from '@/design-system/components/Card';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { Select } from '@/design-system/components/Select';
import { Skeleton } from '@/design-system/components/Skeleton';
import { useRank } from '@/shared/api/hooks';
import type { Dimension, Rank, RankMetric } from '@/shared/api/types';
import type { ApiParams } from '@/shared/filters/filters';
import { useRules } from '@/shared/settings/rules';
import { formatMetric, RANK_METRICS } from './metrics';
import { rankOption, splitRank } from './rankOption';

function List({
    title,
    rows,
    startRank,
    metric,
    tone,
    basePath,
    search,
}: {
    title: string;
    rows: Rank['rows'];
    startRank: number;
    metric: RankMetric;
    tone: 'good' | 'bad';
    basePath: string | null;
    search: string;
}) {
    return (
        <div className="min-w-0 flex-1">
            <h3
                className={`mb-2 text-sm font-semibold ${tone === 'good' ? 'text-good' : 'text-bad'}`}
            >
                {title}
            </h3>
            <ol className="flex flex-col gap-1">
                {rows.map((r, i) => (
                    <li
                        key={r.key}
                        className="flex items-center gap-2 rounded-md bg-surface-2 px-3 py-2 text-sm"
                    >
                        <span className="w-6 shrink-0 text-center font-semibold text-muted">
                            {startRank + i}
                        </span>
                        {basePath ? (
                            <Link
                                to={`${basePath}/${r.key}${search}`}
                                className="min-w-0 flex-1 truncate font-medium text-accent"
                            >
                                {r.label}
                            </Link>
                        ) : (
                            <span className="min-w-0 flex-1 truncate font-medium">{r.label}</span>
                        )}
                        <span className="shrink-0 font-semibold">
                            {formatMetric(metric, r.value)}
                        </span>
                    </li>
                ))}
            </ol>
        </div>
    );
}

/** Who is leading and who is behind, on one measure: a leaderboard with the best and weakest side by side. */
export function RankPanel({
    dimension,
    params,
    ready,
}: {
    dimension: Extract<Dimension, 'branch' | 'rep'>;
    params: ApiParams;
    ready: boolean;
}) {
    const { t } = useTranslation();
    const theme = useChartTheme();
    const rules = useRules();
    const { search } = useLocation();
    const [metric, setMetric] = useState<RankMetric>('revenue');
    const rank = useRank({ ...params, dimension, metric }, ready);

    const split = useMemo(
        () => (rank.data ? splitRank(rank.data.rows, rules.topN, rules.bottomN) : null),
        [rank.data, rules.topN, rules.bottomN],
    );
    const option = useMemo(
        () => (split && split.top.length ? rankOption(theme, split, metric) : null),
        [theme, split, metric],
    );
    const eligibleCount = rank.data?.rows.filter((r) => r.eligible).length ?? 0;
    const basePath = dimension === 'branch' ? '/branches' : '/reps';

    return (
        <Card className="flex flex-col gap-4">
            <CardHeader
                title={t(`rank.${dimension}.title`)}
                subtitle={t(`rank.${dimension}.sub`, { top: rules.topN, bottom: rules.bottomN })}
                action={
                    <Select
                        label={t('rank.measure')}
                        value={metric}
                        options={RANK_METRICS.map((m) => ({
                            value: m,
                            label: t(`rank.metric.${m}`),
                        }))}
                        onChange={(v) => setMetric(v as RankMetric)}
                    />
                }
            />
            {rank.isError ? (
                <ErrorState error={rank.error} onRetry={() => rank.refetch()} />
            ) : !split ? (
                <Skeleton className="h-64 w-full" />
            ) : eligibleCount === 0 ? (
                <EmptyState icon={Users} title={t('rank.empty')} />
            ) : (
                <>
                    <ChartCard
                        title=""
                        option={option}
                        ariaLabel={t(`rank.${dimension}.title`)}
                        height={Math.max(160, (split.top.length + split.bottom.length) * 34 + 24)}
                    />
                    <div className="flex flex-col gap-4 md:flex-row">
                        <List
                            title={t('rank.best', { count: split.top.length })}
                            rows={split.top}
                            startRank={1}
                            metric={metric}
                            tone="good"
                            basePath={basePath}
                            search={search}
                        />
                        {split.bottom.length > 0 && (
                            <List
                                title={t('rank.weakest', { count: split.bottom.length })}
                                rows={split.bottom}
                                startRank={eligibleCount - split.bottom.length + 1}
                                metric={metric}
                                tone="bad"
                                basePath={basePath}
                                search={search}
                            />
                        )}
                    </div>
                    {dimension === 'rep' && metric === 'conversion' && (
                        <p className="text-xs text-muted">
                            {t('rank.minLeads', { count: rules.minLeadsRep })}
                        </p>
                    )}
                </>
            )}
        </Card>
    );
}
