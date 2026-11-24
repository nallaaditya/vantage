import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '@/i18n';
import { HealthBadge } from '@/design-system/components/Badge';
import { mockApi, renderApp } from '@/test/utils';
import { SettingsPage } from './SettingsPage';

describe('rules and appearance settings', () => {
    it('saves a changed rule as one rules object', async () => {
        const fetchMock = mockApi({ 'PUT /settings': {} });
        renderApp(<SettingsPage />, '/settings#analysis');

        const lagging = await screen.findByLabelText(/lagging below/i);
        expect(lagging).toHaveValue(50);
        fireEvent.change(lagging, { target: { value: '40' } });
        fireEvent.click(screen.getAllByRole('button', { name: /^save$/i })[1]);

        await waitFor(() =>
            expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(true),
        );
        const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')!;
        const body = JSON.parse(String(put[1]?.body));
        expect(body.rules.laggingRatio).toBe(0.4);
        expect(body.rules.health).toEqual({ good: 0.9, warn: 0.6 });
    });

    it('will not save thresholds that contradict each other', async () => {
        mockApi({});
        renderApp(<SettingsPage />, '/settings#analysis');
        fireEvent.change(await screen.findByLabelText(/watch from/i), { target: { value: '95' } });
        expect(screen.getAllByRole('button', { name: /^save$/i })[1]).toBeDisabled();
    });

    it('shows a custom status name instead of the translated one', async () => {
        mockApi({
            'GET /settings': {
                staleDays: 7,
                asOf: null,
                currencyOverrides: {},
                rules: {},
                appearance: {
                    labels: { good: null, warn: null, bad: 'Urgent', neutral: null },
                    colors: { good: null, warn: null, bad: null },
                },
            },
        });
        renderApp(<HealthBadge status="bad" />);
        expect(await screen.findByText('Urgent')).toBeInTheDocument();
    });
});
