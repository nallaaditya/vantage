import { Scale } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useChartTheme } from '@/design-system/charts/chartTheme';
import { ChartCard } from '@/design-system/charts/ChartCard';
import { Card } from '@/design-system/components/Card';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { KpiTile } from '@/design-system/components/KpiTile';
import { Select } from '@/design-system/components/Select';
import { Skeleton } from '@/design-system/components/Skeleton';
import { formatMetric, RANK_METRICS } from '@/features/rank/metrics';
import { useCompare, useMeta, useSettings } from '@/shared/api/hooks';
import type { Dimension, RankMetric } from '@/shared/api/types';
import { formatDate, formatDelta } from '@/shared/format';
import { compareOption } from './compareOption';
import { comparePeriods, type ComparePreset } from './periods';

const DIMENSIONS: readonly Dimension[] = ['branch', 'rep', 'source', 'model'];
const PRESETS: readonly ComparePreset[] = ['monthOnMonth', 'yearOnYear', 'last30', 'custom'];
const dateInput = 'h-9 rounded-md border border-line bg-surface px-2 text-sm text-fg';

/** Any two periods side by side: this month against last month, this year against last year, or your own dates. */
export function ComparePage() {
    const { t } = useTranslation();
    const theme = useChartTheme();
    const meta = useMeta();
    const settings = useSettings();
    const asOf = settings.data?.asOf ?? meta.data?.asOf ?? null;

    const [preset, setPreset] = useState<ComparePreset>('monthOnMonth');
    const [dimension, setDimension] = useState<Dimension>('branch');
    const [metric, setMetric] = useState<RankMetric>('revenue');
    const base = asOf ? comparePeriods('monthOnMonth', asOf) : null;
    const [custom, setCustom] = useState<{
        aFrom?: string;
        aTo?: string;
        bFrom?: string;
        bTo?: string;
    }>({});

    const periods = useMemo(() => {
        if (!asOf || !base) return null;
        return comparePeriods(preset, asOf, {
            a: { from: custom.aFrom ?? base.a.from, to: custom.aTo ?? base.a.to },
            b: { from: custom.bFrom ?? base.b.from, to: custom.bTo ?? base.b.to },
        });
        // base is derived from asOf
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [preset, asOf, custom]);
    const valid = !!periods && periods.a.from <= periods.a.to && periods.b.from <= periods.b.to;

    const compare = useCompare(
        periods
            ? {
                  dimension,
                  metric,
                  aFrom: periods.a.from,
                  aTo: periods.a.to,
                  bFrom: periods.b.from,
                  bTo: periods.b.to,
                  asOf: settings.data?.asOf ?? undefined,
              }
            : {},
        valid,
    );
    const data = compare.data;
    const labels = periods
        ? {
              a: `${formatDate(periods.a.from)} – ${formatDate(periods.a.to)}`,
              b: `${formatDate(periods.b.from)} – ${formatDate(periods.b.to)}`,
          }
        : { a: '', b: '' };
    const option = useMemo(
        () => (data && labels ? compareOption(theme, data, labels) : null),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [theme, data, labels.a, labels.b],
    );
    const noEarlier = !!data && !data.rows.some((r) => r.b !== null && r.b !== 0);

    return (
        <div className="flex flex-col gap-4">
            <div>
                <h1 className="text-xl font-semibold">{t('compare.title')}</h1>
                <p className="text-muted">{t('compare.subtitle')}</p>
            </div>

            <Card className="flex flex-wrap items-end gap-3">
                <Select
                    label={t('compare.preset')}
                    value={preset}
                    options={PRESETS.map((p) => ({ value: p, label: t(`compare.presets.${p}`) }))}
                    onChange={(v) => setPreset(v as ComparePreset)}
                />
                <Select
                    label={t('compare.by')}
                    value={dimension}
                    options={DIMENSIONS.map((d) => ({
                        value: d,
                        label: t(`compare.dimension.${d}`),
                    }))}
                    onChange={(v) => setDimension(v as Dimension)}
                />
                <Select
                    label={t('rank.measure')}
                    value={metric}
                    options={RANK_METRICS.map((m) => ({ value: m, label: t(`rank.metric.${m}`) }))}
                    onChange={(v) => setMetric(v as RankMetric)}
                />
                {preset === 'custom' && periods && (
                    <>
                        {(
                            [
                                ['aFrom', periods.a.from, 'compare.aFrom'],
                                ['aTo', periods.a.to, 'compare.aTo'],
                                ['bFrom', periods.b.from, 'compare.bFrom'],
                                ['bTo', periods.b.to, 'compare.bTo'],
                            ] as const
                        ).map(([key, value, label]) => (
                            <label
                                key={key}
                                className="flex flex-col gap-1 text-xs font-medium text-muted"
                            >
                                {t(label)}
                                <input
                                    type="date"
                                    value={value}
                                    onChange={(e) =>
                                        setCustom({ ...custom, [key]: e.target.value })
                                    }
                                    className={dateInput}
                                />
                            </label>
                        ))}
                    </>
                )}
            </Card>

            {!valid && periods ? (
                <p className="text-sm text-bad">{t('compare.invalid')}</p>
            ) : compare.isError ? (
                <ErrorState error={compare.error} onRetry={() => compare.refetch()} />
            ) : !data ? (
                <Skeleton className="h-72 w-full" />
            ) : (
                <>
                    <div className="grid gap-3 sm:grid-cols-3">
                        <KpiTile
                            label={t('compare.thisPeriod')}
                            value={formatMetric(metric, data.totals.a)}
                            hint={labels.a}
                        />
                        <KpiTile
                            label={t('compare.thatPeriod')}
                            value={formatMetric(metric, data.totals.b)}
                            hint={labels.b}
                        />
                        <KpiTile
                            label={t('compare.change')}
                            value={
                                data.totals.deltaPct === null
                                    ? '–'
                                    : formatDelta(data.totals.deltaPct)
                            }
                            status={
                                data.totals.deltaPct === null
                                    ? 'neutral'
                                    : data.totals.deltaPct >= 0 === (metric !== 'avgDays')
                                      ? 'good'
                                      : 'bad'
                            }
                        />
                    </div>
                    {noEarlier && <EmptyState icon={Scale} title={t('compare.noEarlier')} />}
                    <ChartCard
                        title={t(`compare.dimension.${dimension}`)}
                        subtitle={t(`rank.metric.${metric}`)}
                        option={option}
                        ariaLabel={t('compare.title')}
                        height={320}
                    />
                    <Card>
                        <div className="-mx-4 overflow-x-auto px-4">
                            <table className="w-full min-w-[520px] text-left text-sm">
                                <thead className="text-xs text-muted">
                                    <tr>
                                        <th className="py-2 pr-3 font-medium">
                                            {t(`compare.dimension.${dimension}`)}
                                        </th>
                                        <th className="px-3 py-2 text-right font-medium">
                                            {labels.a}
                                        </th>
                                        <th className="px-3 py-2 text-right font-medium">
                                            {labels.b}
                                        </th>
                                        <th className="px-3 py-2 text-right font-medium">
                                            {t('compare.change')}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.rows.map((r) => (
                                        <tr key={r.key} className="border-t border-line">
                                            <td className="py-2 pr-3 font-medium">{r.label}</td>
                                            <td className="px-3 py-2 text-right">
                                                {formatMetric(metric, r.a)}
                                            </td>
                                            <td className="px-3 py-2 text-right">
                                                {formatMetric(metric, r.b)}
                                            </td>
                                            <td className="px-3 py-2 text-right">
                                                {r.deltaPct === null
                                                    ? '–'
                                                    : formatDelta(r.deltaPct)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                </>
            )}
        </div>
    );
}
