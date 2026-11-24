import { BarChart3 } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useChartTheme } from '@/design-system/charts/chartTheme';
import { ChartCard } from '@/design-system/charts/ChartCard';
import { EmptyState } from '@/design-system/components/EmptyState';
import type { ReportConfig, ReportResult } from '@/shared/api/types';
import { formatMeasure, measureName } from './format';
import { reportOption } from './reportOption';

/** How strongly two measures move together, in words a person can use. */
function strength(r: number): 'strong' | 'moderate' | 'weak' {
    const a = Math.abs(r);
    return a >= 0.7 ? 'strong' : a >= 0.4 ? 'moderate' : 'weak';
}

export function ReportChart({
    title = '',
    subtitle,
    config,
    result,
    height = 300,
}: {
    /** Leave out when the surrounding card already has a heading */
    title?: string;
    subtitle?: string;
    config: ReportConfig;
    result: ReportResult | undefined;
    height?: number;
}) {
    const { t } = useTranslation();
    const theme = useChartTheme();
    const names = useMemo(
        () => config.measures.map((m) => measureName(t, m)),
        [config.measures, t],
    );
    const option = useMemo(
        () =>
            result && config.chart !== 'table' && result.labels.length
                ? reportOption(theme, config, result, names)
                : null,
        [theme, config, result, names],
    );
    const showCorrelation = config.chart === 'scatter' && result?.correlation != null;

    if (result && result.labels.length === 0) {
        return <EmptyState icon={BarChart3} title={t('reports.noRows')} />;
    }

    return (
        <div className="flex flex-col gap-2">
            {config.chart === 'table' ? (
                <div className="-mx-4 overflow-x-auto px-4">
                    <table className="mt-2 w-full min-w-[420px] text-left text-sm">
                        <thead className="text-xs text-muted">
                            <tr>
                                <th className="py-2 pr-3 font-medium">
                                    {t(`reports.dimension.${config.dimension}`)}
                                </th>
                                {names.map((n) => (
                                    <th key={n} className="px-3 py-2 text-right font-medium">
                                        {n}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {result?.labels.map((l, i) => (
                                <tr key={l} className="border-t border-line">
                                    <td className="py-2 pr-3 font-medium">{l}</td>
                                    {config.measures.map((m, k) => (
                                        <td key={k} className="px-3 py-2 text-right">
                                            {formatMeasure(m, result.series[k][i])}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <ChartCard
                    bare
                    title={title}
                    subtitle={subtitle}
                    option={option}
                    ariaLabel={title || t('reports.title')}
                    height={height}
                />
            )}
            {showCorrelation && result?.correlation != null && (
                <p className="text-sm text-muted">
                    {t('reports.correlation', {
                        r: result.correlation.toFixed(2),
                        strength: t(`reports.strength.${strength(result.correlation)}`),
                        direction: t(
                            result.correlation >= 0
                                ? 'reports.direction.up'
                                : 'reports.direction.down',
                        ),
                    })}
                </p>
            )}
        </div>
    );
}
