import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useChartTheme } from '@/design-system/charts/chartTheme';
import { ChartCard } from '@/design-system/charts/ChartCard';
import { Badge } from '@/design-system/components/Badge';
import { Card } from '@/design-system/components/Card';
import { ErrorState } from '@/design-system/components/ErrorState';
import { useFunnel } from '@/shared/api/hooks';
import { formatMoney } from '@/shared/format';
import type { useDashboardQuery } from '@/shared/filters/useDashboardQuery';
import { reasonsOption, stagesOption } from './funnelOptions';

type Query = ReturnType<typeof useDashboardQuery>;

/** Stage-by-stage funnel and the reasons leads were lost. Used on the Funnel, Branch and Rep screens. */
export function FunnelPanel({ query }: { query: Query }) {
    const { t } = useTranslation();
    const theme = useChartTheme();
    const funnel = useFunnel(query.params, query.ready);
    const data = funnel.data;

    const stages = useMemo(
        () => (data ? stagesOption(theme, data.stages, (s) => t(`funnel.stage.${s}`)) : null),
        [theme, data, t],
    );
    const reasons = useMemo(
        () => (data ? reasonsOption(theme, data.lost.byReason) : null),
        [theme, data],
    );

    if (funnel.isError) return <ErrorState error={funnel.error} onRetry={() => funnel.refetch()} />;

    return (
        <div className="grid gap-4 xl:grid-cols-2">
            <ChartCard
                title={t('funnel.stages')}
                subtitle={t('funnel.stagesSub')}
                option={stages}
                ariaLabel={t('funnel.stages')}
            />
            <div className="flex flex-col gap-4">
                <ChartCard
                    title={t('funnel.lostReasons')}
                    subtitle={t('funnel.lostReasonsSub')}
                    option={reasons}
                    ariaLabel={t('funnel.lostReasons')}
                    height={300}
                    action={
                        <div className="flex gap-2">
                            <Badge tone="accent">{t('funnel.fixable')}</Badge>
                            <Badge>{t('funnel.other')}</Badge>
                        </div>
                    }
                />
                {data && data.lost.total > 0 && (
                    <Card className="text-sm">
                        <p className="font-medium">
                            {t('funnel.lostTotal', {
                                count: data.lost.total,
                                value: formatMoney(data.lost.value),
                            })}
                        </p>
                        <p className="text-muted">
                            {t('funnel.lostFixable', {
                                count: data.lost.fixable.count,
                                value: formatMoney(data.lost.fixable.value),
                            })}
                        </p>
                    </Card>
                )}
            </div>
        </div>
    );
}
