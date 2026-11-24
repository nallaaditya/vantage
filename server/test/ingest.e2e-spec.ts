import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { DataConnector, SourceRow } from '../src/connectors/connector.interface';
import { DatabaseService } from '../src/core/database/database.service';
import { IngestService } from '../src/modules/ingest/ingest.service';
import { API_PREFIX } from '../src/app.setup';
import { createTestApp } from './support/test-app';

const api = (path: string) => `/${API_PREFIX}${path}`;

class FakeConnector implements DataConnector {
    readonly id = 'fake';
    constructor(private readonly rows: SourceRow[]) {}
    async *read() {
        for (const r of this.rows) yield r;
    }
}

describe('Ingest (e2e)', () => {
    let app: NestFastifyApplication;
    let db: DatabaseService;

    beforeAll(async () => {
        app = await createTestApp();
        db = app.get(DatabaseService);
    });

    afterAll(async () => {
        await app.close();
    });

    beforeEach(async () => {
        await request(app.getHttpServer()).delete(api('/ingest/data')).expect(204);
    });

    it('starts empty', async () => {
        const res = await request(app.getHttpServer()).get(api('/ingest/status')).expect(200);
        expect(res.body.hasData).toBe(false);
        expect(res.body.counts.leads).toBe(0);
    });

    it('loads the assignment dataset with no rejected rows', async () => {
        const res = await request(app.getHttpServer()).post(api('/ingest/sample')).expect(200);
        expect(res.body.status).toBe('succeeded');
        expect(res.body.rowsRejected).toBe(0);
        expect(res.body.perEntity.lead.ok).toBe(510);

        const status = await request(app.getHttpServer()).get(api('/ingest/status')).expect(200);
        expect(status.body.hasData).toBe(true);
        expect(status.body.counts).toEqual({
            branches: 5,
            reps: 30,
            leads: 510,
            targets: 35,
            deliveries: 160,
        });
        expect(status.body.dataAsOf).toBe('2025-12-31');
        expect(status.body.lastImport.rowsOk).toBeGreaterThan(700);

        const [{ delivered }] = await db.query<{ delivered: number }>(
            `SELECT count(*) AS delivered FROM leads WHERE branch_id = 'B3' AND status = 'delivered'`,
        );
        expect(delivered).toBe(6);
    });

    it('is safe to run twice (upsert, no duplicates)', async () => {
        await request(app.getHttpServer()).post(api('/ingest/sample')).expect(200);
        await request(app.getHttpServer()).post(api('/ingest/sample')).expect(200);
        const [{ leads, events }] = await db.query<{ leads: number; events: number }>(
            `SELECT (SELECT count(*) FROM leads) AS leads, (SELECT count(*) FROM lead_events) AS events`,
        );
        expect(leads).toBe(510);
        expect(events).toBe(2068); // every status_history entry in the source file
    });

    it('keeps good rows and reports bad ones with the reason', async () => {
        const ingest = app.get(IngestService);
        const summary = await ingest.run(
            new FakeConnector([
                { entity: 'branch', ref: 'B1', data: { id: 'B1', name: 'One', city: 'Chennai' } },
                { entity: 'branch', ref: 'B2', data: { id: '', name: 'No id', city: 'Pune' } },
                {
                    entity: 'rep',
                    ref: 'R1',
                    data: { id: 'R1', name: 'Asha', branchId: 'B1', role: 'sales_officer' },
                },
                {
                    entity: 'rep',
                    ref: 'R2',
                    data: { id: 'R2', name: 'Ghost', branchId: 'NOPE', role: 'sales_officer' },
                },
            ]),
            'test.xlsx',
        );
        expect(summary.perEntity.branch).toEqual({ ok: 1, rejected: 1 });
        expect(summary.perEntity.rep).toEqual({ ok: 1, rejected: 1 });
        expect(summary.errors.map((e) => e.ref).sort()).toEqual(['B2', 'R2']);
        expect(summary.errors.find((e) => e.ref === 'B2')?.message).toMatch(/id/);
        const [{ n }] = await db.query<{ n: number }>('SELECT count(*) AS n FROM reps');
        expect(n).toBe(1);
    });

    it('lists connectors and import history', async () => {
        await request(app.getHttpServer()).post(api('/ingest/sample')).expect(200);
        const c = await request(app.getHttpServer()).get(api('/ingest/connectors')).expect(200);
        expect(c.body.items.find((i: { id: string }) => i.id === 'json-file').available).toBe(true);
        const b = await request(app.getHttpServer()).get(api('/ingest/batches')).expect(200);
        expect(b.body.items[0].status).toBe('succeeded');
    });
});
