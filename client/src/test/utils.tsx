import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

/** Answers fetch calls by path. Keys are matched against the request path (after /api/v1). */
const BASE_ROUTES: Record<string, unknown> = {
    'GET /settings': {
        staleDays: 7,
        asOf: null,
        currencyOverrides: {},
        rules: {
            health: { good: 0.9, warn: 0.6 },
            healthMode: 'target',
            laggingRatio: 0.5,
            minLeadsBranch: 20,
            minLeadsRep: 8,
            severity: { high: 10_000_000, medium: 3_000_000 },
            highDelayShare: 0.4,
            topN: 3,
            bottomN: 3,
            staleShare: { warn: 0.25, bad: 0.5 },
            recoveryRates: {
                stale_leads: 0.3,
                overdue_deals: 0.5,
                lagging_branch: 0.25,
                lagging_rep: 0.25,
                fixable_losses: 0.2,
                delivery_delays: 0.1,
                behind_target: 0,
            },
            fixableLossReasons: ['Financing not approved'],
        },
        ai: {
            maxWords: 400,
            briefingPrompt:
                'Brief the CEO on {scope}: how it is doing overall, the 3 to 5 things that matter most (good and bad), and what to do this week.',
            extraInstructions: '',
        },
        dashboard: {
            widgets: [
                { id: 'headline', visible: true, width: 'full' },
                { id: 'pace', visible: true, width: 'full' },
                { id: 'kpis', visible: true, width: 'full' },
                { id: 'chart', visible: true, width: 'half' },
                { id: 'actions', visible: true, width: 'half' },
                { id: 'drivers', visible: true, width: 'half' },
                { id: 'leaks', visible: true, width: 'half' },
                { id: 'heatmap', visible: true, width: 'full' },
                { id: 'briefing', visible: true, width: 'full' },
            ],
            kpis: ['revenue', 'units', 'leads', 'conversion', 'avgDays', 'atRisk'].map((id) => ({
                id,
                visible: true,
            })),
        },
        appearance: {
            labels: { good: null, warn: null, bad: null, neutral: null },
            colors: { good: null, warn: null, bad: null },
        },
    },
    'GET /currency/rates': {
        base: 'INR',
        date: null,
        source: null,
        items: [{ code: 'INR', rate: 1, overridden: false }],
    },
    'GET /reports': { items: [] },
    'GET /jobs': { items: [] },
    'GET /ai/status': { configured: false, provider: null, model: null },
};

export function mockApi(extra: Record<string, unknown>) {
    const routes = { ...BASE_ROUTES, ...extra };
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(String(input));
        const path = url.pathname.replace('/api/v1', '');
        const key = `${init?.method ?? 'GET'} ${path}`;
        if (!(key in routes)) throw new Error(`Unmocked request: ${key}`);
        return new Response(JSON.stringify(routes[key]), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
        });
    });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
}

export function renderApp(ui: ReactElement, route = '/') {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
        <QueryClientProvider client={client}>
            <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
        </QueryClientProvider>,
    );
}
