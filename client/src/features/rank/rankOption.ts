import { axisStyle, baseOption, type ChartTheme } from '@/design-system/charts/chartTheme';
import type { Rank, RankMetric } from '@/shared/api/types';
import { formatMetric } from './metrics';

export interface RankSplit {
    top: Rank['rows'];
    bottom: Rank['rows'];
}

/** The best N and the weakest M of those who can be ranked, without listing anyone twice. */
export function splitRank(rows: Rank['rows'], topN: number, bottomN: number): RankSplit {
    const eligible = rows.filter((r) => r.eligible);
    const top = eligible.slice(0, topN);
    const bottom = eligible.slice(topN).slice(-bottomN);
    return { top, bottom };
}

/** Best performers in green, weakest in red, on one scale so the gap between them shows. */
export function rankOption(t: ChartTheme, split: RankSplit, metric: RankMetric) {
    const rows = [...split.top, ...split.bottom];
    const axis = axisStyle(t);
    return {
        ...baseOption(t),
        legend: undefined,
        grid: { left: 8, right: 64, top: 8, bottom: 8, containLabel: true },
        tooltip: {
            ...baseOption(t).tooltip,
            trigger: 'axis',
            axisPointer: { type: 'shadow' },
            valueFormatter: (v: number) => formatMetric(metric, v),
        },
        xAxis: {
            type: 'value',
            ...axis,
            splitLine: { lineStyle: { color: t.line, opacity: 0.5 } },
            axisLabel: { color: t.muted, formatter: (v: number) => formatMetric(metric, v) },
        },
        yAxis: {
            type: 'category',
            inverse: true,
            data: rows.map((r) => r.label),
            ...axis,
            splitLine: { show: false },
        },
        series: [
            {
                type: 'bar',
                barMaxWidth: 22,
                data: rows.map((r, i) => ({
                    value: r.value,
                    itemStyle: {
                        color: i < split.top.length ? t.good : t.bad,
                        borderRadius: [0, 4, 4, 0],
                    },
                })),
                label: {
                    show: true,
                    position: 'right',
                    color: t.fg,
                    formatter: (p: { value: number }) => formatMetric(metric, p.value),
                },
            },
        ],
    };
}
