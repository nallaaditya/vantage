import { axisStyle, baseOption, type ChartTheme } from '@/design-system/charts/chartTheme';
import type { Compare } from '@/shared/api/types';
import { formatMetric } from '@/features/rank/metrics';

/** Each branch / rep / source side by side: this period against the one it is compared with. */
export function compareOption(t: ChartTheme, data: Compare, labels: { a: string; b: string }) {
    const axis = axisStyle(t);
    const rows = data.rows.slice(0, 12);
    return {
        ...baseOption(t),
        tooltip: {
            ...baseOption(t).tooltip,
            trigger: 'axis',
            axisPointer: { type: 'shadow' },
            valueFormatter: (v: number | null) => formatMetric(data.metric, v),
        },
        xAxis: { type: 'category', data: rows.map((r) => r.label), ...axis },
        yAxis: {
            type: 'value',
            ...axis,
            axisLabel: { color: t.muted, formatter: (v: number) => formatMetric(data.metric, v) },
        },
        series: [
            {
                name: labels.b,
                type: 'bar',
                data: rows.map((r) => r.b),
                itemStyle: { color: t.muted, borderRadius: [4, 4, 0, 0] },
                barMaxWidth: 28,
            },
            {
                name: labels.a,
                type: 'bar',
                data: rows.map((r) => r.a),
                itemStyle: { color: t.accent, borderRadius: [4, 4, 0, 0] },
                barMaxWidth: 28,
            },
        ],
    };
}
