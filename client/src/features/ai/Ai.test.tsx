import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '@/i18n';
import { mockApi, renderApp } from '@/test/utils';
import { AssistantPage } from './AssistantPage';
import { BriefingCard } from './BriefingCard';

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

describe('AI summary card', () => {
    it('shows nothing when the server has no AI key', async () => {
        const fetchMock = mockApi({});
        const { container } = renderApp(<BriefingCard />);
        await waitFor(() => expect(fetchMock).toHaveBeenCalled());
        expect(container).toBeEmptyDOMElement();
    });

    it('writes a summary on request for the branch and warns about figures not in the data', async () => {
        const fetchMock = mockApi({
            'GET /ai/status': on,
            'POST /ai/briefing': answer('Lakeside converts 7.6%. Recover 23 sales.', ['23']),
        });
        renderApp(<BriefingCard branchId="B3" />);
        fireEvent.click(await screen.findByRole('button', { name: /write a summary/i }));
        expect(await screen.findByText(/lakeside converts 7.6%/i)).toBeInTheDocument();
        expect(screen.getByRole('alert')).toHaveTextContent('23');
        const post = fetchMock.mock.calls.find(([, i]) => i?.method === 'POST')!;
        expect(JSON.parse(String(post[1]?.body))).toEqual({ branchId: 'B3', language: 'en' });
    });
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
