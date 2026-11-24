import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { readSheetRows } from '../src/core/xlsx/xlsx-read';
import { createTestApp, memoryStorage } from './support/test-app';

const api = '/api/v1';

describe('leads and exports (e2e)', () => {
    let app: NestFastifyApplication;
    const http = () => request(app.getHttpServer());

    beforeAll(async () => {
        app = await createTestApp();
        await http().delete(`${api}/ingest/data`).expect(204);
        await http().post(`${api}/ingest/sample`).expect(200);
    });
    afterAll(() => app.close());

    async function finished(jobId: string) {
        for (let i = 0; i < 100; i++) {
            const { body } = await http().get(`${api}/jobs/${jobId}`);
            if (body.status === 'succeeded' || body.status === 'failed') return body;
            await new Promise((r) => setTimeout(r, 50));
        }
        throw new Error('job did not finish');
    }

    it('pages, filters and sorts', async () => {
        const all = await http().get(`${api}/leads?limit=10`).expect(200);
        expect(all.body.total).toBe(510);
        expect(all.body.items).toHaveLength(10);

        const lakeside = await http().get(`${api}/leads?branchId=B3&status=delivered`).expect(200);
        expect(lakeside.body.total).toBe(6);
        expect(lakeside.body.items.every((l: { deliveryDate: string }) => l.deliveryDate)).toBe(
            true,
        );

        const sorted = await http().get(`${api}/leads?sort=dealValue&dir=desc&limit=2`).expect(200);
        expect(sorted.body.items[0].dealValue).toBeGreaterThanOrEqual(
            sorted.body.items[1].dealValue,
        );

        const page2 = await http().get(`${api}/leads?limit=10&offset=10`).expect(200);
        expect(page2.body.items[0].id).not.toBe(all.body.items[0].id);

        const search = await http().get(`${api}/leads?q=L0028`).expect(200);
        expect(search.body.items.map((l: { id: string }) => l.id)).toContain('L0028');
    });

    it('exports exactly what the filters match, as Excel', async () => {
        const started = await http()
            .post(`${api}/exports/leads`)
            .send({ format: 'xlsx', filters: { branchId: 'B3', status: 'delivered' } })
            .expect(201);
        const job = await finished(started.body.jobId);
        expect(job.status).toBe('succeeded');
        expect(job.result.rows).toBe(6);

        const dl = await http().get(`${api}/jobs/${started.body.jobId}/download`).expect(200);
        const key = dl.body.url.replace('memory://', '').split('?')[0];
        const rows: unknown[][] = [];
        for await (const r of readSheetRows(await memoryStorage(app).read(key))) rows.push(r.cells);
        expect(rows).toHaveLength(7);
        expect(rows[0][0]).toBe('Lead ID');
    });

    it('exports only selected ids as JSON', async () => {
        const started = await http()
            .post(`${api}/exports/leads`)
            .send({ format: 'json', ids: ['L0028', 'L0001'] })
            .expect(201);
        const job = await finished(started.body.jobId);
        expect(job.status).toBe('succeeded');
        const dl = await http().get(`${api}/jobs/${started.body.jobId}/download`).expect(200);
        const key = dl.body.url.replace('memory://', '').split('?')[0];
        const parsed = JSON.parse(memoryStorage(app).files.get(key)!.toString());
        expect(parsed.map((l: { id: string }) => l.id).sort()).toEqual(['L0001', 'L0028']);
    });
});
