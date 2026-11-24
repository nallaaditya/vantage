import { axisStyle, baseOption, type ChartTheme } from '@/design-system/charts/chartTheme';
import type { ReportConfig, ReportResult } from '@/shared/api/types';
import { formatMeasure } from './format';

type Names = string[];

/** A chart for a report result. Tables are drawn as HTML elsewhere, so this returns null for them. */
export function reportOption(
    t: ChartTheme,
    config: ReportConfig,
    result: ReportResult,
    names: Names,
) {
    const [first, second] = config.measures;
    const base = baseOption(t);

    if (config.chart === 'pie') {
        return {
            ...base,
            tooltip: {
                ...base.tooltip,
                trigger: 'item',
                valueFormatter: (v: number) => formatMeasure(first, v),
            },
            legend: { ...base.legend, type: 'scroll', top: 'auto', bottom: 0 },
            series: [
                {
                    name: names[0],
                    type: 'pie',
                    radius: ['40%', '68%'],
                    center: ['50%', '42%'],
                    color: t.palette,
                    label: { color: t.fg },
                    data: result.labels.map((l, i) => ({
                        name: l,
                        value: result.series[0][i] ?? 0,
                    })),
                },
            ],
        };
    }

    if (config.chart === 'scatter' && second) {
        return {
            ...base,
            legend: undefined,
            tooltip: {
                ...base.tooltip,
                trigger: 'item',
                formatter: (p: { data: [number, number, string] }) =>
                    `${p.data[2]}<br/>${names[0]}: ${formatMeasure(first, p.data[0])}<br/>${names[1]}: ${formatMeasure(second, p.data[1])}`,
            },
            xAxis: {
                type: 'value',
                name: names[0],
                nameLocation: 'middle',
                nameGap: 28,
                ...axisStyle(t),
                axisLabel: { color: t.muted, formatter: (v: number) => formatMeasure(first, v) },
            },
            yAxis: {
                type: 'value',
                name: names[1],
                ...axisStyle(t),
                axisLabel: { color: t.muted, formatter: (v: number) => formatMeasure(second, v) },
            },
            series: [
                {
                    type: 'scatter',
                    symbolSize: 12,
                    itemStyle: { color: t.accent },
                    data: result.labels
                        .map((l, i) => [result.series[0][i], result.series[1][i], l])
                        .filter((d) => d[0] !== null && d[1] !== null),
                },
            ],
        };
    }

    const axis = axisStyle(t);
    return {
        ...base,
        tooltip: {
            ...base.tooltip,
            trigger: 'axis',
            axisPointer: { type: config.chart === 'bar' ? 'shadow' : 'line' },
            valueFormatter: (v: number | null) => formatMeasure(first, v),
        },
        xAxis: { type: 'category', data: result.labels, ...axis },
        yAxis: {
            type: 'value',
            ...axis,
            axisLabel: { color: t.muted, formatter: (v: number) => formatMeasure(first, v) },
        },
        series: config.measures.map((_m, i) => ({
            name: names[i],
            type: config.chart === 'line' ? 'line' : 'bar',
            data: result.series[i],
            itemStyle: { color: t.palette[i % t.palette.length], borderRadius: [4, 4, 0, 0] },
            barMaxWidth: 36,
            ...(config.chart === 'line' ? { smooth: false, symbolSize: 6 } : {}),
            // ponytail: one shared axis, so measures on very different scales need separate reports
        })),
    };
}
