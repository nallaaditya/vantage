import { Info } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useChartTheme } from '@/design-system/charts/chartTheme';
import { ChartCard } from '@/design-system/charts/ChartCard';
import { Badge } from '@/design-system/components/Badge';
import { Card } from '@/design-system/components/Card';
import { ErrorState } from '@/design-system/components/ErrorState';
import { KpiTile, KpiTileSkeleton } from '@/design-system/components/KpiTile';
import { useForecast, useMeta, useSettings } from '@/shared/api/hooks';
import { formatDate, formatMoney, formatNumber } from '@/shared/format';
import { forecastOption } from './forecastOption';
import { WhatIfPanel } from './WhatIfPanel';

export function ForecastPage() {
    const { t } = useTranslation();
    const theme = useChartTheme();
    const settings = useSettings();
    const meta = useMeta();
    const forecast = useForecast(settings.data?.asOf, settings.isSuccess && meta.isSuccess);
    const f = forecast.data;

    const option = useMemo(
        () =>
            f
                ? forecastOption(theme, f, {
                      actual: t('forecast.chart.actual'),
                      outlook: t('forecast.chart.outlook'),
                      next: t('forecast.chart.next'),
                  })
                : null,
        [theme, f, t],
    );

    if (forecast.isError)
        return <ErrorState error={forecast.error} onRetry={() => forecast.refetch()} />;

    return (
        <div className="flex flex-col gap-4">
            <div>
                <h1 className="text-xl font-semibold">{t('forecast.title')}</h1>
                <p className="text-muted">
                    {f
                        ? t('forecast.subtitle', { date: formatDate(f.asOf), days: f.runRateDays })
                        : ' '}
                </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {f ? (
                    <>
                        <KpiTile
                            label={t('forecast.kpi.runRate')}
                            value={formatMoney(f.group.runRate)}
                            hint={t('forecast.kpi.runRateHint', { days: f.runRateDays })}
                        />
                        <KpiTile
                            label={t('forecast.kpi.pipeline')}
                            value={formatMoney(f.group.weightedPipeline)}
                            hint={t('forecast.kpi.pipelineHint', {
                                open: formatMoney(f.group.openValue),
                            })}
                        />
                        <KpiTile
                            label={t('forecast.kpi.coverage')}
                            value={
                                f.group.coverage === null
                                    ? '—'
                                    : t('forecast.kpi.months', {
                                          // `count` selects the singular or plural wording; `n` is the text shown
                                          count: f.group.coverage,
                                          n: formatNumber(f.group.coverage, 1, true),
                                      })
                            }
                            hint={t('forecast.kpi.coverageHint')}
                        />
                        <KpiTile
                            label={t('forecast.kpi.target')}
                            value={formatMoney(f.group.avgMonthlyTarget)}
                            hint={t('forecast.kpi.targetHint')}
                        />
                    </>
                ) : (
                    Array.from({ length: 4 }, (_, i) => <KpiTileSkeleton key={i} />)
                )}
            </div>

            <ChartCard
                title={t('forecast.chart.title')}
                subtitle={t('forecast.chart.subtitle')}
                option={option}
                ariaLabel={t('forecast.chart.title')}
            />

            {f && (
                <Card>
                    <h2 className="mb-3 text-md font-semibold">{t('forecast.branches.title')}</h2>
                    <div className="-mx-4 overflow-x-auto px-4">
                        <table className="w-full min-w-[720px] text-left text-sm">
                            <thead className="text-xs uppercase tracking-wider text-muted">
                                <tr>
                                    <th className="py-2 pr-3">{t('forecast.branches.branch')}</th>
                                    <th className="px-3 py-2 text-right">
                                        {t('forecast.branches.runRate')}
                                    </th>
                                    <th className="px-3 py-2 text-right">
                                        {t('forecast.branches.open')}
                                    </th>
                                    <th className="px-3 py-2 text-right">
                                        {t('forecast.branches.weighted')}
                                    </th>
                                    <th className="px-3 py-2 text-right">
                                        {t('forecast.branches.coverage')}
                                    </th>
                                    <th className="py-2 pl-3 text-right">
                                        {t('forecast.branches.target')}
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {f.branches.map((b) => (
                                    <tr key={b.id} className="border-t border-line">
                                        <td className="py-2 pr-3 font-medium">{b.name}</td>
                                        <td className="px-3 py-2 text-right">
                                            {formatMoney(b.runRate)}
                                        </td>
                                        <td className="px-3 py-2 text-right">
                                            {formatMoney(b.openValue)}
                                            <div className="text-xs text-muted">
                                                {t('forecast.branches.leads', {
                                                    count: b.openCount,
                                                })}
                                            </div>
                                        </td>
                                        <td className="px-3 py-2 text-right">
                                            {formatMoney(b.weightedPipeline)}
                                            {b.basis === 'group' && (
                                                <div className="mt-0.5">
                                                    <Badge tone="info">
                                                        {t('forecast.branches.groupOdds')}
                                                    </Badge>
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-3 py-2 text-right">
                                            {b.coverage === null
                                                ? '—'
                                                : `${formatNumber(b.coverage, 1, true)}×`}
                                        </td>
                                        <td className="py-2 pl-3 text-right">
                                            {formatMoney(b.avgMonthlyTarget)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <p className="mt-3 flex items-start gap-2 text-xs text-muted">
                        <Info size={14} aria-hidden className="mt-0.5 shrink-0" />
                        {t('forecast.method')}
                    </p>
                </Card>
            )}

            {f && <WhatIfPanel runRate={f.group.runRate} />}
        </div>
    );
}
