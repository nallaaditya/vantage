import { axisStyle, baseOption, type ChartTheme } from '@/design-system/charts/chartTheme';
import type { Forecast } from '@/shared/api/types';
import { formatMoney, formatMonthYear } from '@/shared/format';

/** Past months as solid bars, then one lighter bar for the next 30 days at the current run-rate. */
export function forecastOption(
    t: ChartTheme,
    f: Forecast,
    labels: { actual: string; outlook: string; next: string },
) {
    const axis = axisStyle(t);
    const months = [...f.history.map((h) => formatMonthYear(h.month)), labels.next];
    return {
        ...baseOption(t),
        tooltip: {
            ...baseOption(t).tooltip,
            trigger: 'axis',
            valueFormatter: (v: number) => formatMoney(v),
        },
        xAxis: { type: 'category', data: months, ...axis },
        yAxis: {
            type: 'value',
            ...axis,
            axisLabel: { color: t.muted, formatter: (v: number) => formatMoney(v) },
        },
        series: [
            {
                name: labels.actual,
                type: 'bar',
                stack: 'rev',
                data: [...f.history.map((h) => h.revenue), null],
                itemStyle: { color: t.accent, borderRadius: [4, 4, 0, 0] },
                barMaxWidth: 40,
            },
            {
                name: labels.outlook,
                type: 'bar',
                stack: 'rev',
                data: [...f.history.map(() => null), f.group.runRate],
                itemStyle: {
                    color: t.accent,
                    opacity: 0.45,
                    borderColor: t.accent,
                    borderType: 'dashed',
                    borderRadius: [4, 4, 0, 0],
                },
                barMaxWidth: 40,
            },
        ],
    };
}
