import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

/** Answers fetch calls by path. Keys are matched against the request path (after /api/v1). */
const BASE_ROUTES: Record<string, unknown> = {
    'GET /settings': { staleDays: 7, asOf: null, currencyOverrides: {} },
    'GET /currency/rates': {
        base: 'INR',
        date: null,
        source: null,
        items: [{ code: 'INR', rate: 1, overridden: false }],
    },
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
