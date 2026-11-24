import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '@/i18n';
import { mockApi, renderApp } from '@/test/utils';
import { SettingsPage } from './SettingsPage';

describe('AI writing settings', () => {
    it('saves the word limit and house style as one object', async () => {
        const fetchMock = mockApi({ 'PUT /settings': {} });
        renderApp(<SettingsPage />, '/settings#ai');

        fireEvent.change(await screen.findByLabelText(/longest answer/i), {
            target: { value: '600' },
        });
        fireEvent.change(screen.getByLabelText(/house style/i), {
            target: { value: 'Keep sentences short.' },
        });
        const save = screen.getAllByRole('button', { name: /^save$/i }).at(-1)!;
        await waitFor(() => expect(save).toBeEnabled());
        fireEvent.click(save);

        await waitFor(() =>
            expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(true),
        );
        const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')!;
        expect(JSON.parse(String(put[1]?.body)).ai).toMatchObject({
            maxWords: 600,
            extraInstructions: 'Keep sentences short.',
        });
    });

    it('will not save a limit outside 100 to 1500', async () => {
        mockApi({});
        renderApp(<SettingsPage />, '/settings#ai');
        fireEvent.change(await screen.findByLabelText(/longest answer/i), {
            target: { value: '50' },
        });
        expect(screen.getAllByRole('button', { name: /^save$/i }).at(-1)).toBeDisabled();
    });
});

describe('settings sections', () => {
    it('shows one group at a time and follows the address', async () => {
        mockApi({});
        renderApp(<SettingsPage />, '/settings#ai');
        expect(await screen.findByLabelText(/longest answer/i)).toBeInTheDocument();
        expect(screen.queryByLabelText(/lagging below/i)).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Analysis and rules' }));
        expect(await screen.findByLabelText(/lagging below/i)).toBeInTheDocument();
        expect(screen.queryByLabelText(/longest answer/i)).not.toBeInTheDocument();
    });

    it('opens on General, with the theme and language', async () => {
        mockApi({});
        renderApp(<SettingsPage />, '/settings');
        expect(await screen.findByText('Appearance')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'General' })).toHaveAttribute(
            'aria-current',
            'page',
        );
    });
});
