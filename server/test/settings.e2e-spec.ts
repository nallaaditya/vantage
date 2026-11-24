import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { DatabaseService } from '../src/core/database/database.service';
import { createTestApp } from './support/test-app';

const api = '/api/v1';

describe('settings and currency (e2e)', () => {
    let app: NestFastifyApplication;
    let db: DatabaseService;
    const http = () => request(app.getHttpServer());

    beforeAll(async () => {
        app = await createTestApp();
        db = app.get(DatabaseService);
    });
    afterAll(async () => {
        restoreFetch();
        await app.close();
    });
    beforeEach(async () => {
        await db.query('DELETE FROM app_settings');
        await db.query('DELETE FROM fx_rates');
    });

    const realFetch = global.fetch;
    function restoreFetch() {
        global.fetch = realFetch;
    }
    function fakeRates(handler: (url: string) => unknown) {
        global.fetch = jest.fn(async (input: string | URL) => {
            const body = handler(String(input));
            if (body === 'fail') return new Response('nope', { status: 503 });
            return new Response(JSON.stringify(body), { status: 200 });
        }) as typeof fetch;
    }

    it('returns defaults, saves a patch and rejects bad values', async () => {
        const first = await http().get(`${api}/settings`).expect(200);
        expect(first.body).toEqual({ staleDays: 7, asOf: null, currencyOverrides: {} });

        const saved = await http()
            .put(`${api}/settings`)
            .send({ staleDays: 14, asOf: '2025-12-15' })
            .expect(200);
        expect(saved.body).toMatchObject({ staleDays: 14, asOf: '2025-12-15' });
        expect((await http().get(`${api}/settings`)).body.staleDays).toBe(14);

        await http().put(`${api}/settings`).send({ staleDays: 0 }).expect(400);
        await http()
            .put(`${api}/settings`)
            .send({ currencyOverrides: { usd: 84 } })
            .expect(400);
    });

    it('uses live rates, caches them and lets a manual rate win', async () => {
        fakeRates(() => ({
            result: 'success',
            time_last_update_utc: 'Mon, 24 Nov 2026 00:00:01 +0000',
            rates: { INR: 1, USD: 0.012, EUR: 0.011, JPY: 1.8, XYZ: 5 },
        }));
        const live = await http().get(`${api}/currency/rates`).expect(200);
        expect(live.body.source).toBe('open.er-api.com');
        expect(live.body.date).toBe('2026-11-24');
        expect(live.body.items.find((i: { code: string }) => i.code === 'USD').rate).toBe(0.012);
        expect(live.body.items.map((i: { code: string }) => i.code)).not.toContain('XYZ');

        await http().get(`${api}/currency/rates`).expect(200);
        expect(global.fetch).toHaveBeenCalledTimes(1); // second answer came from the cache

        await http()
            .put(`${api}/settings`)
            .send({ currencyOverrides: { USD: 100 } })
            .expect(200);
        const manual = await http().get(`${api}/currency/rates`).expect(200);
        const usd = manual.body.items.find((i: { code: string }) => i.code === 'USD');
        expect(usd).toEqual({ code: 'USD', rate: 0.01, overridden: true });
    });

    it('falls back to the second provider, then to rupees only', async () => {
        fakeRates((url) =>
            url.includes('frankfurter') ? { date: '2026-11-23', rates: { USD: 0.0119 } } : 'fail',
        );
        const backup = await http().get(`${api}/currency/rates`).expect(200);
        expect(backup.body.source).toBe('frankfurter.dev');
        expect(backup.body.items.map((i: { code: string }) => i.code)).toEqual(['INR', 'USD']);

        await db.query('DELETE FROM fx_rates');
        fakeRates(() => 'fail');
        const none = await http().get(`${api}/currency/rates`).expect(200);
        expect(none.body.source).toBeNull();
        expect(none.body.items).toEqual([{ code: 'INR', rate: 1, overridden: false }]);
    });
});
