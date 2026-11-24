import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '@/i18n';
import { meta } from '@/test/fixtures';
import { mockApi, renderApp } from '@/test/utils';
import { ForecastPage } from './ForecastPage';

const row = (coverage: number | null) => ({
    id: 'all',
    name: 'Group',
    runRate: 82_000_000,
    openCount: 62,
    openValue: 152_000_000,
    weightedPipeline: 124_000_000,
    basis: 'group',
    avgMonthlyTarget: 508_000_000,
    coverage,
});

const forecast = (coverage: number | null) => ({
    asOf: '2025-12-31',
    outlookDays: 30,
    runRateDays: 90,
    group: row(coverage),
    branches: [],
    history: [{ month: '2025-12-01', revenue: 122_000_000 }],
    stageRates: [],
});

describe('forecast tiles', () => {
    it('writes pipeline cover as a number of months, never a raw key', async () => {
        mockApi({ 'GET /metrics/meta': meta, 'GET /forecast': forecast(0.9) });
        renderApp(<ForecastPage />);
        expect(await screen.findByText('0.9 months')).toBeInTheDocument();
        expect(screen.queryByText(/forecast\.kpi/)).not.toBeInTheDocument();
    });

    it('uses the singular for exactly one month', async () => {
        mockApi({ 'GET /metrics/meta': meta, 'GET /forecast': forecast(1) });
        renderApp(<ForecastPage />);
        expect(await screen.findByText('1 month')).toBeInTheDocument();
    });
});
