import { axisStyle, baseOption, type ChartTheme } from '@/design-system/charts/chartTheme';
import type { Funnel } from '@/shared/api/types';
import { formatNumber, formatPercent } from '@/shared/format';

const horizontalBars = (t: ChartTheme, categories: string[]) => {
    const axis = axisStyle(t);
    return {
        ...baseOption(t),
        legend: undefined,
        grid: { left: 8, right: 56, top: 8, bottom: 8, containLabel: true },
        tooltip: { ...baseOption(t).tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
        xAxis: {
            type: 'value',
            ...axis,
            splitLine: { lineStyle: { color: t.line, opacity: 0.5 } },
        },
        yAxis: {
            type: 'category',
            inverse: true,
            data: categories,
            ...axis,
            splitLine: { show: false },
        },
    };
};

/** Stage reach as horizontal bars; each bar is labelled with its count and the step conversion. */
export function stagesOption(
    t: ChartTheme,
    stages: Funnel['stages'],
    label: (s: string) => string,
) {
    return {
        ...horizontalBars(
            t,
            stages.map((s) => label(s.status)),
        ),
        tooltip: {
            ...baseOption(t).tooltip,
            trigger: 'axis',
            axisPointer: { type: 'shadow' },
            valueFormatter: (v: number) => formatNumber(v),
        },
        series: [
            {
                type: 'bar',
                data: stages.map((s) => s.reached),
                itemStyle: { color: t.accent, borderRadius: [0, 4, 4, 0] },
                barMaxWidth: 28,
                label: {
                    show: true,
                    position: 'right',
                    color: t.fg,
                    formatter: (p: { dataIndex: number; value: number }) => {
                        const conv = stages[p.dataIndex].conversionFromPrevious;
                        return conv === null
                            ? formatNumber(p.value)
                            : `${formatNumber(p.value)}  (${formatPercent(conv)})`;
                    },
                },
            },
        ],
    };
}

/** Loss reasons as bars; reasons the dealership controls are drawn in the accent colour. */
export function reasonsOption(t: ChartTheme, reasons: Funnel['lost']['byReason']) {
    return {
        ...horizontalBars(
            t,
            reasons.map((r) => r.reason),
        ),
        series: [
            {
                type: 'bar',
                data: reasons.map((r) => ({
                    value: r.count,
                    itemStyle: {
                        color: r.fixable ? t.accent : t.muted,
                        opacity: r.fixable ? 1 : 0.55,
                        borderRadius: [0, 4, 4, 0],
                    },
                })),
                barMaxWidth: 22,
                label: { show: true, position: 'right', color: t.fg },
            },
        ],
    };
}
