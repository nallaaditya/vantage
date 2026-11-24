import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '@/i18n';
import { insights, meta, patterns } from '@/test/fixtures';
import { mockApi, renderApp } from '@/test/utils';
import { ActionsPage } from './ActionsPage';

const base = insights.items[0];
const many = Array.from({ length: 25 }, (_, i) => ({
    ...base,
    id: `a${i}`,
    severity: (i < 4 ? 'high' : i < 14 ? 'medium' : 'low') as 'high' | 'medium' | 'low',
    recoverable: i === 24 ? 99_000_000 : 1_000 * i,
    params: { ...base.params, branch: `Branch ${i}` },
}));
const list = {
    ...insights,
    summary: { valueAtStake: 1, recoverable: 1, bySeverity: { high: 4, medium: 10, low: 11 } },
    items: many,
};

function setup() {
    mockApi({
        'GET /metrics/meta': meta,
        'GET /insights': list,
        'GET /insights/patterns': patterns,
    });
    renderApp(<ActionsPage />);
}

describe('Action Center with many actions', () => {
    it('shows ten at a time and offers the rest', async () => {
        setup();
        expect(await screen.findByText(/^25 actions/)).toBeInTheDocument();
        expect(
            screen.getAllByRole('button', { name: /Branch \d+ converts|converts 7.6%/ }),
        ).toHaveLength(10);
        fireEvent.click(screen.getByRole('button', { name: /Show 10 more \(15 remaining\)/ }));
        expect(screen.getAllByRole('button', { name: /converts 7.6%/ })).toHaveLength(20);
    });

    it('filters by severity with counts, and can rank by recoverable rupees', async () => {
        setup();
        await screen.findByText(/^25 actions/);
        fireEvent.click(screen.getByRole('button', { name: /^High\s*4$/ }));
        expect(await screen.findByText(/^4 actions/)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /^High\s*4$/ })).toHaveAttribute(
            'aria-pressed',
            'true',
        );

        fireEvent.click(screen.getByRole('button', { name: /^All\s*25$/ }));
        fireEvent.click(screen.getByRole('radio', { name: /Recoverable/ }));
        const first = screen.getAllByRole('button', { name: /converts 7.6%/ })[0];
        expect(first).toHaveTextContent('Low');
    });
});
