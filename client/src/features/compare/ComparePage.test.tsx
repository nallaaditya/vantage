import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '@/i18n';
import { meta } from '@/test/fixtures';
import { mockApi, renderApp } from '@/test/utils';
import { ComparePage } from './ComparePage';

const compare = {
    dimension: 'branch',
    metric: 'revenue',
    a: { from: '2025-12-01', to: '2025-12-31' },
    b: { from: '2024-12-01', to: '2024-12-31' },
    totals: { a: 122_250_000, b: 0, deltaPct: null },
    rows: [{ key: 'B1', label: 'Downtown Toyota', a: 50_000_000, b: null, deltaPct: null }],
};

describe('compare page', () => {
    it('says so when the earlier period has no data', async () => {
        mockApi({ 'GET /metrics/meta': meta, 'GET /metrics/compare': compare });
        renderApp(<ComparePage />);
        expect(await screen.findByText(/no data in the comparison period/i)).toBeInTheDocument();
        expect(screen.getAllByText('Downtown Toyota').length).toBeGreaterThan(0);
    });
});
