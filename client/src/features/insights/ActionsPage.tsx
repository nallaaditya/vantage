import { CheckCircle2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { Segmented } from '@/design-system/components/Segmented';
import { Skeleton } from '@/design-system/components/Skeleton';
import { KpiTile } from '@/design-system/components/KpiTile';
import { FilterBar } from '@/features/filters/FilterBar';
import { useInsights, usePatterns } from '@/shared/api/hooks';
import { formatMoney, formatNumber } from '@/shared/format';
import { useDashboardQuery } from '@/shared/filters/useDashboardQuery';
import { InsightCard } from './InsightCard';
import { PatternCard } from './PatternCard';

/** Everything that needs attention, most urgent first, each with the rupees at stake and a next step. */
export function ActionsPage() {
    const { t } = useTranslation();
    const query = useDashboardQuery();
    const insights = useInsights(query.params, 30, query.ready);
    // patterns come from the whole history, whatever period the actions above are for
    const patterns = usePatterns({ ...query.params, from: undefined, to: undefined }, query.ready);
    const [order, setOrder] = useState<'urgency' | 'recoverable'>('urgency');
    const items = useMemo(() => {
        const list = insights.data?.items;
        return list && order === 'recoverable'
            ? [...list].sort((a, b) => b.recoverable - a.recoverable)
            : list;
    }, [insights.data, order]);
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
                    {insights.data && (
                        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                            <KpiTile
                                label={t('actions.stake')}
                                value={formatMoney(insights.data.summary.valueAtStake)}
                            />
                            <KpiTile
                                label={t('actions.recoverable')}
                                value={formatMoney(insights.data.summary.recoverable)}
                                status="good"
                                hint={t('actions.recoverableHint')}
                            />
                            <KpiTile
                                label={t('severity.high')}
                                value={formatNumber(insights.data.summary.bySeverity.high)}
                                status="bad"
                            />
                            <KpiTile
                                label={t('severity.medium')}
                                value={formatNumber(insights.data.summary.bySeverity.medium)}
                                status="warn"
                            />
                        </div>
                    )}
                    <Segmented
                        label={t('actions.rankBy')}
                        value={order}
                        options={[
                            { value: 'urgency', label: t('actions.rank.urgency') },
                            { value: 'recoverable', label: t('actions.rank.recoverable') },
                        ]}
                        onChange={(v) => setOrder(v as 'urgency' | 'recoverable')}
                    />
                    {order === 'recoverable' && (
                        <div className="grid gap-3 lg:grid-cols-2">
                            {items.map((i) => (
                                <InsightCard key={i.id} insight={i} />
                            ))}
                        </div>
                    )}
                    {(order === 'urgency' ? (['high', 'medium', 'low'] as const) : []).map(
                        (sev) => {
                            const group = items.filter((i) => i.severity === sev);
                            return group.length === 0 ? null : (
                                <section key={sev} className="flex flex-col gap-3">
                                    <h2 className="text-md font-semibold">
                                        {t(`severity.${sev}`)} · {group.length}
                                    </h2>
                                    <div className="grid gap-3 lg:grid-cols-2">
                                        {group.map((i) => (
                                            <InsightCard key={i.id} insight={i} />
                                        ))}
                                    </div>
                                </section>
                            );
                        },
                    )}
                </>
            )}
            {patterns.data && (
                <section className="flex flex-col gap-3">
                    <div>
                        <h2 className="text-lg font-semibold">{t('patterns.title')}</h2>
                        <p className="text-sm text-muted">{t('patterns.sub')}</p>
                    </div>
                    {patterns.data.items.length === 0 ? (
                        <p className="text-sm text-muted">{t('patterns.none')}</p>
                    ) : (
                        <div className="grid gap-3 lg:grid-cols-2">
                            {patterns.data.items.map((p) => (
                                <PatternCard key={p.id} pattern={p} />
                            ))}
                        </div>
                    )}
                    {!patterns.data.notes.seasonalityReliable && (
                        <p className="text-xs text-muted">
                            {t('patterns.seasonal', { months: patterns.data.notes.months })}
                        </p>
                    )}
                </section>
            )}
        </div>
    );
}
