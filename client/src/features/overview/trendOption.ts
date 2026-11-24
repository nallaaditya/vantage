import type { ChartTheme } from '@/design-system/charts/chartTheme';
import { axisStyle, baseOption } from '@/design-system/charts/chartTheme';
import type { Overview } from '@/shared/api/types';
import { formatMoney, formatMonth } from '@/shared/format';

/** Monthly delivered revenue as bars, with the prorated target as a dashed line when there is one. */
export function trendOption(
    t: ChartTheme,
    trend: Overview['trend'],
    labels: { revenue: string; target: string },
) {
    const hasTarget = trend.some((m) => m.targetRevenue !== null);
    const axis = axisStyle(t);
    return {
        ...baseOption(t),
        tooltip: {
            ...baseOption(t).tooltip,
            trigger: 'axis',
            valueFormatter: (v: number) => formatMoney(v),
        },
        xAxis: { type: 'category', data: trend.map((m) => formatMonth(m.month)), ...axis },
        yAxis: {
            type: 'value',
            ...axis,
            axisLabel: { color: t.muted, formatter: (v: number) => formatMoney(v) },
        },
        series: [
            {
                name: labels.revenue,
                type: 'bar',
                data: trend.map((m) => m.revenue),
                itemStyle: { color: t.accent, borderRadius: [4, 4, 0, 0] },
                barMaxWidth: 40,
            },
            ...(hasTarget
                ? [
                      {
                          name: labels.target,
                          type: 'line',
                          data: trend.map((m) => m.targetRevenue),
                          lineStyle: { color: t.warn, type: 'dashed', width: 2 },
                          itemStyle: { color: t.warn },
                          symbolSize: 6,
                      },
                  ]
                : []),
        ],
    };
}
