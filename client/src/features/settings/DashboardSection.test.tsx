import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '@/i18n';
import { mockApi, renderApp } from '@/test/utils';
import { SettingsPage } from './SettingsPage';

describe('overview layout settings', () => {
    it('saves a hidden card and a moved card as the new layout', async () => {
        const fetchMock = mockApi({ 'PUT /settings': {} });
        renderApp(<SettingsPage />, '/settings#layout');

        fireEvent.click(await screen.findByLabelText('Move down: Headline'));
        fireEvent.click(screen.getAllByRole('checkbox', { name: 'Where money is leaking' })[0]);
        const save = screen.getAllByRole('button', { name: /^save$/i })[0];
        await waitFor(() => expect(save).toBeEnabled());
        fireEvent.click(save);

        await waitFor(() =>
            expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(true),
        );
        const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')!;
        const { dashboard } = JSON.parse(String(put[1]?.body));
        expect(dashboard.widgets.slice(0, 2).map((w: { id: string }) => w.id)).toEqual([
            'pace',
            'headline',
        ]);
        expect(dashboard.widgets.find((w: { id: string }) => w.id === 'leaks').visible).toBe(false);
        expect(dashboard.kpis).toHaveLength(6);
    });
});
