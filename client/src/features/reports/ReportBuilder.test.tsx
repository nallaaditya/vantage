import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import '@/i18n';
import { meta } from '@/test/fixtures';
import { mockApi, renderApp } from '@/test/utils';
import { ReportBuilder } from './ReportBuilder';

const catalog = {
    charts: ['bar', 'line', 'pie', 'scatter', 'table'],
    dimensions: ['branch', 'rep', 'source'],
    fields: [
        { id: 'leads', aggregates: ['count'] },
        { id: 'dealValue', aggregates: ['sum', 'avg', 'min', 'max'] },
        { id: 'daysToDeliver', aggregates: ['avg', 'min', 'max'] },
    ],
};
const result = { labels: ['Lakeside Toyota'], series: [[10_670_000]], correlation: null };

function setup() {
    return mockApi({
        'GET /metrics/meta': meta,
        'GET /reports/catalog': catalog,
        'POST /reports/preview': result,
        'POST /reports': { id: 'r1' },
    });
}

describe('report builder', () => {
    it('previews as you choose and saves the description it built', async () => {
        const fetchMock = setup();
        renderApp(
            <Routes>
                <Route path="/reports/new" element={<ReportBuilder />} />
                <Route path="/reports" element={<p>list</p>} />
            </Routes>,
            '/reports/new',
        );

        fireEvent.change(await screen.findByLabelText('Name'), {
            target: { value: 'Revenue by source' },
        });
        fireEvent.change(screen.getByLabelText('Group by (X axis)'), {
            target: { value: 'source' },
        });
        // a field that does not offer the chosen aggregate falls back to one it does
        fireEvent.change(screen.getByLabelText('Field'), { target: { value: 'daysToDeliver' } });
        expect((screen.getByLabelText('How') as HTMLSelectElement).value).toBe('avg');

        await waitFor(() =>
            expect(
                fetchMock.mock.calls.some(
                    ([url, init]) =>
                        String(url).includes('/reports/preview') &&
                        JSON.parse(String(init?.body)).dimension === 'source',
                ),
            ).toBe(true),
        );

        fireEvent.click(screen.getByRole('button', { name: /^save$/i }));
        await waitFor(() => expect(screen.getByText('list')).toBeInTheDocument());
        const post = fetchMock.mock.calls.find(
            ([url, init]) => String(url).endsWith('/reports') && init?.method === 'POST',
        )!;
        expect(JSON.parse(String(post[1]?.body))).toMatchObject({
            name: 'Revenue by source',
            showOnDashboard: false,
            config: {
                chart: 'bar',
                dimension: 'source',
                measures: [{ field: 'daysToDeliver', aggregate: 'avg' }],
            },
        });
    });

    it('asks for a second measure before a scatter chart can be drawn', async () => {
        setup();
        renderApp(<ReportBuilder />, '/reports/new');
        fireEvent.change(await screen.findByLabelText('Chart type'), {
            target: { value: 'scatter' },
        });
        expect((await screen.findAllByText(/needs two measures/i)).length).toBeGreaterThan(0);
        expect(screen.getByRole('button', { name: /^save$/i })).toBeDisabled();
    });
});
