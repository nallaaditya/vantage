import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '@/i18n';
import { mockApi, renderApp } from '@/test/utils';
import { AssistantPage } from './AssistantPage';

const on = { configured: true, provider: 'groq', model: 'llama' };
const answer = (text: string, unverified: string[] = []) => ({
    text,
    provider: 'groq',
    model: 'llama',
    asOf: '2025-12-31',
    basedOn: ['group'],
    unverified,
    cached: false,
});

describe('assistant', () => {
    it('explains how to switch it on when no key is set', async () => {
        mockApi({});
        renderApp(<AssistantPage />);
        expect(await screen.findByText(/ai is not switched on/i)).toBeInTheDocument();
    });

    it('answers a question and sends the earlier turns with the next one', async () => {
        const fetchMock = mockApi({
            'GET /ai/status': on,
            'POST /ai/ask': answer('Lakeside Toyota needs the most help.'),
        });
        renderApp(<AssistantPage />);
        const box = await screen.findByLabelText(/ask a question about your data/i);
        fireEvent.change(box, { target: { value: 'Which branch is worst?' } });
        fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
        expect(await screen.findByText(/needs the most help/i)).toBeInTheDocument();

        fireEvent.change(box, { target: { value: 'And the best?' } });
        fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
        await waitFor(() =>
            expect(fetchMock.mock.calls.filter(([, i]) => i?.method === 'POST')).toHaveLength(2),
        );
        const second = fetchMock.mock.calls.filter(([, i]) => i?.method === 'POST')[1];
        expect(JSON.parse(String(second[1]?.body))).toEqual({
            question: 'And the best?',
            language: 'en',
            history: [
                { role: 'user', text: 'Which branch is worst?' },
                { role: 'assistant', text: 'Lakeside Toyota needs the most help.' },
            ],
        });
    });
});
