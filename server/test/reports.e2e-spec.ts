import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { API_PREFIX } from '../src/app.setup';
import { createTestApp } from './support/test-app';

const api = (path: string) => `/${API_PREFIX}${path}`;

describe('Reports (e2e)', () => {
    let app: NestFastifyApplication;
    const http = () => request(app.getHttpServer());

    beforeAll(async () => {
        app = await createTestApp();
        await http().delete(api('/ingest/data')).expect(204);
        await http().post(api('/ingest/sample')).expect(200);
    });
    afterAll(async () => {
        await app.close();
    });

    const config = (over: object = {}) => ({
        chart: 'bar',
        dimension: 'branch',
        measures: [{ field: 'dealValue', aggregate: 'sum' }],
        ...over,
    });

    it('lists what can be built', async () => {
        const { body } = await http().get(api('/reports/catalog')).expect(200);
        expect(body.charts).toContain('scatter');
        expect(
            body.fields.find((f: { id: string }) => f.id === 'daysToDeliver').aggregates,
        ).toEqual(['avg', 'min', 'max']);
    });

    it('counts leads per branch and the parts add up to all leads', async () => {
        const { body } = await http()
            .post(api('/reports/preview'))
            .send(config({ measures: [{ field: 'leads', aggregate: 'count' }] }))
            .expect(200);
        expect(body.labels).toHaveLength(5);
        const total = body.series[0].reduce((n: number, v: number) => n + v, 0);
        expect(total).toBe(510);
        expect(body.correlation).toBeNull();
    });

    it('applies filters and can report days to deliver by month', async () => {
        const all = await http()
            .post(api('/reports/preview'))
            .send(config({ measures: [{ field: 'leads', aggregate: 'count' }] }))
            .expect(200);
        const one = await http()
            .post(api('/reports/preview'))
            .send(
                config({
                    measures: [{ field: 'leads', aggregate: 'count' }],
                    filters: { branchId: 'B3' },
                }),
            )
            .expect(200);
        expect(one.body.labels).toHaveLength(1);
        expect(one.body.series[0][0]).toBeLessThan(
            all.body.series[0].reduce((n: number, v: number) => n + v, 0),
        );

        const days = await http()
            .post(api('/reports/preview'))
            .send(
                config({
                    chart: 'line',
                    dimension: 'deliveredMonth',
                    measures: [{ field: 'daysToDeliver', aggregate: 'avg' }],
                    sort: { by: 'label', dir: 'asc' },
                }),
            )
            .expect(200);
        expect(days.body.labels[0]).toMatch(/^\d{4}-\d{2}$/);
        expect([...days.body.labels]).toEqual([...days.body.labels].sort());
    });

    it('gives a correlation for two measures per group', async () => {
        const { body } = await http()
            .post(api('/reports/preview'))
            .send(
                config({
                    chart: 'scatter',
                    dimension: 'rep',
                    measures: [
                        { field: 'leads', aggregate: 'count' },
                        { field: 'dealValue', aggregate: 'sum' },
                    ],
                    limit: 50,
                }),
            )
            .expect(200);
        expect(body.series).toHaveLength(2);
        expect(body.correlation).toBeGreaterThanOrEqual(-1);
        expect(body.correlation).toBeLessThanOrEqual(1);
    });

    it('refuses things off the list and combinations that make no sense', async () => {
        await http()
            .post(api('/reports/preview'))
            .send(config({ dimension: 'l.id; DROP TABLE leads' }))
            .expect(400);
        await http()
            .post(api('/reports/preview'))
            .send(config({ measures: [{ field: 'daysToDeliver', aggregate: 'sum' }] }))
            .expect(400);
        await http()
            .post(api('/reports/preview'))
            .send(config({ chart: 'scatter' }))
            .expect(400);
        await http()
            .post(api('/reports/preview'))
            .send(config({ limit: 5000 }))
            .expect(400);
        // nothing was dropped
        await http().get(api('/metrics/overview')).expect(200);
    });

    it('saves, runs, shows on the dashboard, and deletes a report', async () => {
        const created = await http()
            .post(api('/reports'))
            .send({ name: 'Leads by source', config: config({ dimension: 'source' }) })
            .expect(201);
        const id = created.body.id;
        expect(created.body.showOnDashboard).toBe(false);

        const run = await http()
            .get(api(`/reports/${id}/result`))
            .expect(200);
        expect(run.body.labels.length).toBeGreaterThan(0);

        const pinned = await http()
            .put(api(`/reports/${id}`))
            .send({
                name: 'Revenue by source',
                config: config({ dimension: 'source' }),
                showOnDashboard: true,
            })
            .expect(200);
        expect(pinned.body.showOnDashboard).toBe(true);
        expect((await http().get(api('/reports')).expect(200)).body.items).toHaveLength(1);

        await http()
            .delete(api(`/reports/${id}`))
            .expect(204);
        await http()
            .get(api(`/reports/${id}`))
            .expect(404);
        await http().get(api('/reports/not-a-uuid')).expect(400);
    });
});
