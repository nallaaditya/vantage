import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { createTestApp } from './support/test-app';

const api = '/api/v1';

describe('forecast (e2e)', () => {
    let app: NestFastifyApplication;
    const http = () => request(app.getHttpServer());

    beforeAll(async () => {
        app = await createTestApp();
        await http().delete(`${api}/ingest/data`).expect(204);
    });
    afterAll(() => app.close());

    it('says there is no data before anything is loaded', async () => {
        const res = await http().get(`${api}/forecast`).expect(409);
        expect(res.body.error.code).toBe('NO_DATA');
    });

    it('builds an outlook for each branch from the sample data', async () => {
        await http().post(`${api}/ingest/sample`).expect(200);
        const { body } = await http().get(`${api}/forecast`).expect(200);

        expect(body.asOf).toBe('2025-12-31');
        expect(body.branches).toHaveLength(5);
        expect(body.runRateDays).toBe(90);
        expect(body.history.length).toBeGreaterThanOrEqual(5);

        const sum = (k: 'runRate' | 'weightedPipeline' | 'openCount') =>
            body.branches.reduce((n: number, b: Record<string, number>) => n + b[k], 0);
        expect(body.group.runRate).toBeCloseTo(sum('runRate'), 0);
        expect(body.group.weightedPipeline).toBeCloseTo(sum('weightedPipeline'), 0);
        expect(body.group.openCount).toBe(sum('openCount'));
        expect(body.group.openCount).toBe(62);

        // a weighted pipeline can never exceed what is open
        for (const b of body.branches) expect(b.weightedPipeline).toBeLessThanOrEqual(b.openValue);

        // later stages convert better than earlier ones
        const rate = (s: string) =>
            body.stageRates.find((r: { status: string }) => r.status === s).rate;
        expect(rate('order_placed')).toBeGreaterThan(rate('new'));
    });
});
