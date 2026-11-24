import { fireEvent, screen, within } from '@testing-library/react';
import { funnel, insights, meta, overview, patterns, reps, status } from '@/test/fixtures';
import { mockApi, renderApp } from '@/test/utils';
import { App } from './App';

const routes = {
    'GET /ingest/status': status(true),
    'GET /metrics/meta': {
        ...meta,
        reps: [{ id: 'SR16', name: 'Venkat Mishra', branchId: 'B3' }],
    },
    'GET /metrics/overview': overview,
    'GET /metrics/reps': reps,
    'GET /metrics/funnel': funnel,
    'GET /insights': insights,
    'GET /insights/patterns': patterns,
};

describe('drill-down', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('branch page: breadcrumb, reps in the branch and the funnel', async () => {
        mockApi(routes);
        renderApp(<App />, '/branches/B3');

        expect(
            await screen.findByRole('heading', { level: 1, name: 'Lakeside Toyota' }),
        ).toBeInTheDocument();
        const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' });
        expect(within(crumbs).getByRole('link', { name: 'Overview' })).toHaveAttribute('href', '/');

        expect(await screen.findByRole('link', { name: 'Venkat Mishra' })).toHaveAttribute(
            'href',
            '/reps/SR16',
        );
        expect(screen.getByText('Leads reaching each stage')).toBeInTheDocument();
        expect(screen.getByText(/69 leads lost, worth ₹17.3 Cr/)).toBeInTheDocument();
        // the branch is fixed by the path, so there is no branch filter to change
        expect(screen.queryByLabelText('Branch')).not.toBeInTheDocument();
    });

    it('rep page: trail back to the branch and a note that reps have no target', async () => {
        mockApi(routes);
        renderApp(<App />, '/reps/SR16');

        expect(
            await screen.findByRole('heading', { level: 1, name: 'Venkat Mishra' }),
        ).toBeInTheDocument();
        const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' });
        expect(within(crumbs).getByRole('link', { name: 'Lakeside Toyota' })).toHaveAttribute(
            'href',
            '/branches/B3',
        );
        expect(screen.getByText(/Targets are set per branch/)).toBeInTheDocument();
    });

    it('says so when a branch does not exist', async () => {
        mockApi(routes);
        renderApp(<App />, '/branches/B9');
        expect(await screen.findByText('This branch was not found.')).toBeInTheDocument();
    });

    it('Action Center lists ranked actions with their next step', async () => {
        mockApi(routes);
        renderApp(<App />, '/actions');
        expect(
            await screen.findByText('Lakeside Toyota converts 7.6% against 31.4%'),
        ).toBeInTheDocument();
        expect(screen.getByText(/^1 action/)).toBeInTheDocument();
        // each action is one line until it is opened
        expect(
            screen.queryByText(/Review lead follow-up and finance approvals/),
        ).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /Lakeside Toyota converts 7.6%/ }));
        expect(screen.getByText(/Review lead follow-up and finance approvals/)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Open branch/ })).toHaveAttribute(
            'href',
            '/branches/B3',
        );
        // what keeps repeating, with the evidence and a plan
        expect(
            await screen.findByText('Social media brings leads but few deliveries'),
        ).toBeInTheDocument();
        expect(screen.getByText('Seen in 72 past deals')).toBeInTheDocument();
        expect(
            screen.getByText('Shift marketing spend towards sources that deliver'),
        ).toBeInTheDocument();
        expect(screen.getByText(/Seasonal patterns need 12 or more months/)).toBeInTheDocument();
    });

    it('Funnel page shows stage reach and loss totals', async () => {
        mockApi(routes);
        renderApp(<App />, '/funnel');
        expect(await screen.findByText('Leads reaching each stage')).toBeInTheDocument();
        expect(
            await screen.findByText(/19 of them for reasons the dealership can fix/),
        ).toBeInTheDocument();
    });
});
