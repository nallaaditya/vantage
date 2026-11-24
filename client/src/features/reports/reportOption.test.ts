import { describe, expect, it } from 'vitest';
import type { ChartTheme } from '@/design-system/charts/chartTheme';
import type { ReportConfig } from '@/shared/api/types';
import { reportOption } from './reportOption';

const theme: ChartTheme = {
    fg: '#000',
    muted: '#666',
    line: '#ddd',
    surface: '#fff',
    accent: '#00f',
    good: '#0a0',
    warn: '#fa0',
    bad: '#f00',
    palette: ['#1', '#2', '#3', '#4', '#5', '#6', '#7', '#8'],
};
const config = (over: Partial<ReportConfig>): ReportConfig => ({
    chart: 'bar',
    dimension: 'branch',
    measures: [{ field: 'leads', aggregate: 'count' }],
    filters: {},
    sort: { by: 'value', dir: 'desc' },
    limit: 20,
    ...over,
});
const result = {
    labels: ['A', 'B'],
    series: [
        [1, 2],
        [10, 20],
    ],
    correlation: 1,
};

describe('reportOption', () => {
    it('draws one bar series per measure', () => {
        const o = reportOption(
            theme,
            config({
                measures: [
                    { field: 'leads', aggregate: 'count' },
                    { field: 'dealValue', aggregate: 'sum' },
                ],
            }),
            result,
            ['Leads', 'Revenue'],
        ) as { series: Array<{ type: string; name: string }> };
        expect(o.series.map((s) => s.type)).toEqual(['bar', 'bar']);
        expect(o.series.map((s) => s.name)).toEqual(['Leads', 'Revenue']);
    });

    it('puts the first measure on X and the second on Y for a scatter, labelled by group', () => {
        const o = reportOption(
            theme,
            config({
                chart: 'scatter',
                measures: [
                    { field: 'leads', aggregate: 'count' },
                    { field: 'dealValue', aggregate: 'sum' },
                ],
            }),
            result,
            ['Leads', 'Revenue'],
        ) as { series: Array<{ data: unknown[][] }> };
        expect(o.series[0].data).toEqual([
            [1, 10, 'A'],
            [2, 20, 'B'],
        ]);
    });

    it('draws a pie from the first measure', () => {
        const o = reportOption(theme, config({ chart: 'pie' }), result, ['Leads']) as {
            series: Array<{ type: string; data: Array<{ name: string; value: number }> }>;
        };
        expect(o.series[0].type).toBe('pie');
        expect(o.series[0].data).toEqual([
            { name: 'A', value: 1 },
            { name: 'B', value: 2 },
        ]);
    });
});
