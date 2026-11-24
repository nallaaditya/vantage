import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { API_PREFIX } from '../src/app.setup';
import { createTestApp } from './support/test-app';

const api = (path: string) => `/${API_PREFIX}${path}`;

interface Item {
    id: string;
    type: string;
    severity: 'high' | 'medium' | 'low';
    count: number;
    valueAtStake: number;
    branchId: string | null;
    repId: string | null;
    leadIds: string[];
    params: Record<string, string | number>;
}

describe('Insights (e2e)', () => {
    let app: NestFastifyApplication;
    const get = (path: string) => request(app.getHttpServer()).get(api(path));
    const items = async (path = '/insights?limit=50'): Promise<Item[]> =>
        (await get(path).expect(200)).body.items;

    beforeAll(async () => {
        app = await createTestApp();
        await request(app.getHttpServer()).delete(api('/ingest/data')).expect(204);
        await request(app.getHttpServer()).post(api('/ingest/sample')).expect(200);
    });

    afterAll(async () => {
        await app.close();
    });

    it('is ranked by urgency, then rupees at stake', async () => {
        const list = await items();
        const urgency: Record<string, number> = {
            lagging_branch: 1,
            overdue_deals: 2,
            stale_leads: 2,
            lagging_rep: 3,
            fixable_losses: 4,
            delivery_delays: 4,
            behind_target: 5,
        };
        for (let i = 1; i < list.length; i++) {
            const a = list[i - 1];
            const b = list[i];
            expect(urgency[a.type] * 1e13 - a.valueAtStake).toBeLessThanOrEqual(
                urgency[b.type] * 1e13 - b.valueAtStake,
            );
        }
        expect(list[0].type).toBe('lagging_branch');
    });

    it('names who should act and how much is realistically recoverable', async () => {
        const { body } = await get('/insights?limit=50').expect(200);
        const rep = body.items.find((i: { type: string }) => i.type === 'lagging_rep');
        expect(rep.owner.kind).toBe('rep');
        expect(rep.owner.name).toEqual(expect.any(String));
        const stale = body.items.find((i: { type: string }) => i.type === 'stale_leads');
        expect(stale.recoverable).toBe(Math.round(stale.valueAtStake * 0.3));
        const behind = body.items.find((i: { type: string }) => i.type === 'behind_target');
        expect(behind?.recoverable ?? 0).toBe(0);
        expect(body.summary.recoverable).toBeLessThan(body.summary.valueAtStake);
        expect(
            body.summary.bySeverity.high +
                body.summary.bySeverity.medium +
                body.summary.bySeverity.low,
        ).toBe(body.items.length);
    });

    it('finds repeating patterns with the evidence behind each and a ranked plan', async () => {
        const { body } = await get('/insights/patterns').expect(200);
        expect(body.notes.months).toBeLessThan(12);
        expect(body.notes.seasonalityReliable).toBe(false);
        for (const p of body.items) {
            expect(p.evidenceCount).toBeGreaterThan(0);
            expect(['high', 'medium', 'low']).toContain(p.confidence);
            expect(p.steps.length).toBeGreaterThan(0);
            expect(p.recoverable).toBeLessThanOrEqual(p.valueAtStake);
        }
        const rec = body.items.map((p: { recoverable: number }) => p.recoverable);
        expect(rec).toEqual([...rec].sort((a, b) => b - a));
        const weak = body.items.find((p: { type: string }) => p.type === 'weak_source');
        expect(weak.params.source).toBe('social_media');
        expect(weak.params.leads).toBe(72);
        expect(weak.confidence).toBe('high');
    });

    it('flags Lakeside as the lagging branch with the sales it missed', async () => {
        const lag = (await items()).find((i) => i.type === 'lagging_branch');
        expect(lag).toBeDefined();
        expect(lag?.branchId).toBe('B3');
        expect(lag?.severity).toBe('high');
        expect(lag?.params).toMatchObject({ branch: 'Lakeside Toyota', leads: 79, units: 6 });
        expect(lag?.count).toBeGreaterThan(10);
        expect(lag?.valueAtStake).toBeGreaterThan(20_000_000);
    });

    it('finds stale open leads per rep, with example leads', async () => {
        const stale = (await items()).filter((i) => i.type === 'stale_leads');
        expect(stale.length).toBeGreaterThan(0);
        for (const s of stale) {
            expect(s.repId).toBeTruthy();
            expect(s.leadIds.length).toBeGreaterThan(0);
            expect(s.leadIds.length).toBeLessThanOrEqual(5);
            expect(s.params.days).toBe(7);
        }
        // never more than the 39 stale leads that exist
        expect(stale.reduce((n, s) => n + s.count, 0)).toBeLessThanOrEqual(39);
    });

    it('a longer stale threshold finds fewer leads', async () => {
        const total = async (days: number) =>
            (await items(`/insights?limit=50&staleDays=${days}`))
                .filter((i) => i.type === 'stale_leads')
                .reduce((n, s) => n + s.count, 0);
        expect(await total(30)).toBeLessThan(await total(7));
    });

    it('counts recoverable losses: financing and unresponsive follow-up', async () => {
        const fixable = (await items()).filter((i) => i.type === 'fixable_losses');
        expect(fixable.reduce((n, f) => n + f.count, 0)).toBe(76);
        expect(['Financing not approved', 'Unresponsive after follow-up']).toContain(
            fixable[0].params.topReason,
        );
    });

    it('reports late deliveries and their main cause', async () => {
        const d = (await items()).find((i) => i.type === 'delivery_delays');
        expect(d?.params).toMatchObject({ count: 72, total: 160, share: 45 });
        expect(d?.severity).toBe('high');
        expect(d?.params.topReason).toBe('Customer requested date change');
    });

    it('notes the target gap but never lets it outrank the actions', async () => {
        const list = await items();
        const gap = list.find((i) => i.type === 'behind_target');
        expect(gap?.severity).toBe('medium');
        expect(gap?.params.attainment).toBeLessThan(15);
    });

    it('scopes to one branch and respects the limit', async () => {
        const list = await items('/insights?branchId=B3&limit=3');
        expect(list.length).toBeLessThanOrEqual(3);
        expect(list.every((i) => i.branchId === 'B3')).toBe(true);
    });
});
