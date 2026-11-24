import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '@/i18n';
import { meta } from '@/test/fixtures';
import { mockApi, renderApp } from '@/test/utils';
import { LeadsPage } from './LeadsPage';

const lead = (id: string, name: string) => ({
    id,
    customerName: name,
    phone: null,
    source: 'walk_in',
    model: 'Camry',
    status: 'negotiation',
    repId: 'SR1',
    repName: 'Meera Menon',
    branchId: 'B1',
    branchName: 'Downtown Toyota',
    createdAt: '2025-12-01T10:00:00.000Z',
    lastActivityAt: '2025-12-20T10:00:00.000Z',
    expectedCloseDate: null,
    dealValue: 3_000_000,
    lostReason: null,
    deliveryDate: null,
});

function setup() {
    return mockApi({
        'GET /metrics/meta': meta,
        'GET /leads': {
            items: [lead('L1', 'Asha Rao'), lead('L2', 'Ravi Kumar')],
            total: 120,
            offset: 0,
            limit: 50,
        },
        'POST /exports/leads': { jobId: 'job-1' },
    });
}

describe('leads explorer', () => {
    it('selects the loaded rows, offers to select everything that matches, and exports without a list of ids', async () => {
        const fetchMock = setup();
        renderApp(<LeadsPage />, '/leads?status=negotiation');

        expect(await screen.findByText('Asha Rao')).toBeInTheDocument();
        expect(screen.getByText(/showing 2 of 120 leads/i)).toBeInTheDocument();

        fireEvent.click(screen.getByLabelText(/select all loaded leads/i));
        fireEvent.click(
            await screen.findByRole('button', { name: /select all 120 matching leads/i }),
        );
        expect(screen.getByText(/all 120 matching leads are selected/i)).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /export selected/i }));
        await waitFor(() =>
            expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(true),
        );
        const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!;
        expect(JSON.parse(String(post[1]?.body))).toEqual({
            format: 'xlsx',
            filters: { status: 'negotiation' },
        });
    });

    it('exports only the ticked rows when some are picked', async () => {
        const fetchMock = setup();
        renderApp(<LeadsPage />);
        fireEvent.click(await screen.findByLabelText(/select ravi kumar/i));
        expect(screen.getByText(/1 lead selected/i)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'JSON' }));
        await waitFor(() =>
            expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'POST')).toBe(true),
        );
        const post = fetchMock.mock.calls.find(([, i]) => i?.method === 'POST')!;
        expect(JSON.parse(String(post[1]?.body))).toMatchObject({ format: 'json', ids: ['L2'] });
    });
});
