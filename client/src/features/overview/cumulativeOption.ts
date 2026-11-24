import type { ChartTheme } from '@/design-system/charts/chartTheme';
import { axisStyle, baseOption } from '@/design-system/charts/chartTheme';
import type { Overview } from '@/shared/api/types';
import { formatDate, formatMoney } from '@/shared/format';

/** Running revenue against the running target. Both climb together, so the gap between them is readable. */
export function cumulativeOption(
    t: ChartTheme,
    points: Overview['cumulative'],
    labels: { revenue: string; target: string },
) {
    const hasTarget = points.some((p) => p.target !== null);
    const axis = axisStyle(t);
    return {
        ...baseOption(t),
        tooltip: {
            ...baseOption(t).tooltip,
            trigger: 'axis',
            valueFormatter: (v: number | null) => (v === null ? '' : formatMoney(v)),
        },
        xAxis: {
            type: 'category',
            data: points.map((p) => formatDate(p.day)),
            ...axis,
            boundaryGap: false,
        },
        yAxis: {
            type: 'value',
            ...axis,
            axisLabel: { color: t.muted, formatter: (v: number) => formatMoney(v) },
        },
        series: [
            {
                name: labels.revenue,
                type: 'line',
                data: points.map((p) => p.revenue),
                showSymbol: false,
                lineStyle: { color: t.accent, width: 3 },
                itemStyle: { color: t.accent },
                areaStyle: { color: t.accent, opacity: 0.12 },
            },
            ...(hasTarget
                ? [
                      {
                          name: labels.target,
                          type: 'line',
                          data: points.map((p) => p.target),
                          showSymbol: false,
                          lineStyle: { color: t.warn, type: 'dashed', width: 2 },
                          itemStyle: { color: t.warn },
                      },
                  ]
                : []),
        ],
    };
}
