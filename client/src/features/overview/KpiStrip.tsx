import { useRules } from '@/shared/settings/rules';
import { useTranslation } from 'react-i18next';
import { KpiTile, KpiTileSkeleton } from '@/design-system/components/KpiTile';
import type { Overview } from '@/shared/api/types';
import { formatDays, formatMoney, formatNumber, formatPercent } from '@/shared/format';

export function KpiStrip({ overview }: { overview: Overview | undefined }) {
    const rules = useRules();
    const { t } = useTranslation();
    if (!overview) {
        return (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
                {Array.from({ length: 6 }, (_, i) => (
                    <KpiTileSkeleton key={i} />
                ))}
            </div>
        );
    }

    const { kpis, pipeline, staleDays } = overview;
    const vs = t('kpi.vsPrevious');
    const staleShare = pipeline.openCount ? pipeline.staleCount / pipeline.openCount : 0;

    return (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
            <KpiTile
                label={t('kpi.revenue')}
                value={formatMoney(kpis.revenue.value)}
                delta={kpis.revenue.deltaPct}
                deltaLabel={vs}
                status={kpis.revenue.status}
                hint={
                    kpis.revenue.target !== null
                        ? t('kpi.ofTarget', {
                              pct: formatPercent(kpis.revenue.attainment),
                              target: formatMoney(kpis.revenue.target),
                          })
                        : undefined
                }
            />
            <KpiTile
                label={t('kpi.units')}
                value={formatNumber(kpis.units.value)}
                delta={kpis.units.deltaPct}
                deltaLabel={vs}
                status={kpis.units.status}
                hint={
                    kpis.units.target !== null
                        ? t('kpi.ofTarget', {
                              pct: formatPercent(kpis.units.attainment),
                              target: formatNumber(kpis.units.target),
                          })
                        : undefined
                }
            />
            <KpiTile
                label={t('kpi.leads')}
                value={formatNumber(kpis.leads.value)}
                delta={kpis.leads.deltaPct}
                deltaLabel={vs}
            />
            <KpiTile
                label={t('kpi.conversion')}
                value={formatPercent(kpis.conversion.value, 1)}
                delta={kpis.conversion.deltaPct}
                deltaLabel={vs}
                hint={t('kpi.leadsWon')}
            />
            <KpiTile
                label={t('kpi.avgDays')}
                value={formatDays(kpis.avgDaysToDeliver.value)}
                delta={kpis.avgDaysToDeliver.deltaPct}
                higherIsBetter={false}
                deltaLabel={vs}
            />
            <KpiTile
                label={t('kpi.atRisk')}
                value={formatNumber(pipeline.staleCount)}
                status={
                    staleShare > rules.staleShare.bad
                        ? 'bad'
                        : staleShare > rules.staleShare.warn
                          ? 'warn'
                          : 'good'
                }
                hint={`${formatMoney(pipeline.staleValue)} · ${t('kpi.quietFor', { days: staleDays })}`}
            />
        </div>
    );
}
