import { fireEvent, screen } from '@testing-library/react';
import { insights, meta, overview, status } from '@/test/fixtures';
import { mockApi, renderApp } from '@/test/utils';
import { App } from './App';

const dataRoutes = {
    'GET /ingest/status': status(true),
    'GET /metrics/meta': meta,
    'GET /metrics/overview': overview,
    'GET /insights': insights,
};

describe('App', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('shows the first-run screen and loads data when the workspace is empty', async () => {
        const fetchMock = mockApi({
            'GET /ingest/status': status(false),
            'POST /ingest/sample': { status: 'succeeded' },
        });
        renderApp(<App />);

        const button = await screen.findByRole('button', { name: 'Load the dealership data' });
        expect(screen.getByText('Welcome to Vantage')).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Intelligence' })).toBeInTheDocument();

        button.click();
        await vi.waitFor(() =>
            expect(fetchMock).toHaveBeenCalledWith(
                expect.stringContaining('/ingest/sample'),
                expect.objectContaining({ method: 'POST' }),
            ),
        );
    });

    it('opens on the Overview with the headline, KPIs and the branch league', async () => {
        mockApi(dataRoutes);
        renderApp(<App />);

        expect(
            await screen.findByText(/Lakeside Toyota converts 7.6% of its leads against 31.4%/),
        ).toBeInTheDocument();
        expect(screen.getByText('₹38.9 Cr')).toBeInTheDocument();
        expect(screen.getByText('12% of ₹313 Cr target')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Lakeside Toyota' })).toHaveAttribute(
            'href',
            '/branches/B3',
        );
        expect(screen.getByText('Are we hitting the number?')).toBeInTheDocument();
        expect(screen.getByText(/Jun 2025 · Day 31 of 31/)).toBeInTheDocument();
        expect(screen.getByText('Why are we off?')).toBeInTheDocument();
        expect(screen.getByText('Where is the money leaking?')).toBeInTheDocument();
        expect(screen.getByText('Leads going cold')).toBeInTheDocument();
        // all-time view has no earlier period, so no comparison line is shown
        expect(screen.queryByText(/Compared with/)).not.toBeInTheDocument();
    });

    it('shows a translated error with a retry when the API is down', async () => {
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
        renderApp(<App />);
        expect(await screen.findByText(/The server cannot be reached/)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    });

    it('has grouped navigation and a theme switch', async () => {
        mockApi(dataRoutes);
        renderApp(<App />);
        expect(await screen.findByText('Analytics')).toBeInTheDocument();
        expect(screen.getByRole('radiogroup', { name: 'Theme' })).toBeInTheDocument();
    });

    it('offers every screen on a phone through the More menu', async () => {
        mockApi(dataRoutes);
        renderApp(<App />, '/');
        fireEvent.click(await screen.findByRole('button', { name: 'More' }));
        for (const name of [
            'Reps',
            'Funnel',
            'Compare',
            'Forecast',
            'Reports',
            'Leads',
            'Import',
            'Downloads',
        ]) {
            expect(screen.getAllByRole('link', { name }).length).toBeGreaterThan(0);
        }
    });
});
