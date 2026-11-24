import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { API_PREFIX } from '../src/app.setup';
import { createTestApp } from './support/test-app';

const api = (path: string) => `/${API_PREFIX}${path}`;

// Expected values were computed independently from dealership_data.json.
describe('Metrics (e2e)', () => {
    let app: NestFastifyApplication;
    const get = (path: string) => request(app.getHttpServer()).get(api(path));

    beforeAll(async () => {
        app = await createTestApp();
        await request(app.getHttpServer()).delete(api('/ingest/data')).expect(204);
        await request(app.getHttpServer()).post(api('/ingest/sample')).expect(200);
    });

    afterAll(async () => {
        await app.close();
    });

    it('returns 409 NO_DATA on an empty workspace', async () => {
        await request(app.getHttpServer()).delete(api('/ingest/data')).expect(204);
        const res = await get('/metrics/overview').expect(409);
        expect(res.body.error.code).toBe('NO_DATA');
        await request(app.getHttpServer()).post(api('/ingest/sample')).expect(200);
    });

    it('meta lists filter options and date bounds', async () => {
        const { body } = await get('/metrics/meta').expect(200);
        expect(body.asOf).toBe('2025-12-31');
        expect(body.minDate).toBe('2025-06-01');
        expect(body.branches).toHaveLength(5);
        expect(body.reps).toHaveLength(25);
        expect(body.sources).toContain('walk_in');
    });

    describe('overview over the whole dataset', () => {
        it('matches the source data', async () => {
            const { body } = await get('/metrics/overview').expect(200);
            expect(body.range).toEqual({ from: '2025-06-01', to: '2025-12-31' });
            expect(body.kpis.leads.value).toBe(510);
            expect(body.kpis.units.value).toBe(160);
            expect(body.kpis.revenue.value).toBe(388_760_000);
            expect(body.kpis.conversion.value).toBeCloseTo(160 / 510, 3);
            expect(body.kpis.avgDaysToDeliver.value).toBeCloseTo(18.325, 2);
            // all seven months of targets are inside the range
            expect(body.kpis.units.target).toBe(1426);
            expect(body.kpis.revenue.target).toBe(3_130_141_531);
            expect(body.kpis.revenue.status).toBe('bad');
        });

        it('counts open and stale pipeline as of the last data day', async () => {
            const { body } = await get('/metrics/overview').expect(200);
            expect(body.pipeline).toEqual({
                openCount: 62,
                openValue: 151_540_000,
                staleCount: 39,
                staleValue: 91_610_000,
            });
        });

        it('ranks every branch and shows Lakeside as the outlier', async () => {
            const { body } = await get('/metrics/overview').expect(200);
            const byId = Object.fromEntries(body.branches.map((b: { id: string }) => [b.id, b]));
            expect(byId.B3).toMatchObject({ leads: 79, units: 6, revenue: 10_670_000 });
            expect(byId.B5).toMatchObject({ leads: 127, units: 47, revenue: 114_320_000 });
            expect(byId.B3.conversion).toBeCloseTo(6 / 79, 3);
            expect(body.headline.key).toBe('headline.branchLagging');
            expect(body.headline.params.branch).toBe('Lakeside Toyota');
        });

        it('has a monthly trend that adds up', async () => {
            const { body } = await get('/metrics/overview').expect(200);
            expect(body.trend.map((t: { month: string }) => t.month)).toEqual([
                '2025-06-01',
                '2025-07-01',
                '2025-08-01',
                '2025-09-01',
                '2025-10-01',
                '2025-11-01',
                '2025-12-01',
            ]);
            const units = body.trend.reduce((n: number, t: { units: number }) => n + t.units, 0);
            expect(units).toBe(160);
        });
    });

    describe('time range and filters', () => {
        it('December only, compared with the 31 days before it', async () => {
            const { body } = await get('/metrics/overview?from=2025-12-01&to=2025-12-31').expect(
                200,
            );
            expect(body.kpis.units.value).toBe(52);
            expect(body.kpis.revenue.value).toBe(122_250_000);
            expect(body.kpis.leads.value).toBe(75);
            expect(body.previousRange).toEqual({ from: '2025-10-31', to: '2025-11-30' });
            expect(body.kpis.units.previous).toBeGreaterThan(0);
            expect(body.kpis.units.deltaPct).not.toBeNull();
        });

        it('scopes every number to one branch', async () => {
            const { body } = await get('/metrics/overview?branchId=B3').expect(200);
            expect(body.kpis.leads.value).toBe(79);
            expect(body.kpis.units.value).toBe(6);
            expect(body.branches).toHaveLength(1);
            expect(body.branches[0].id).toBe('B3');
        });

        it('does not compare a source filter against branch targets', async () => {
            const { body } = await get('/metrics/overview?source=walk_in').expect(200);
            expect(body.kpis.revenue.target).toBeNull();
            expect(body.kpis.revenue.status).toBe('neutral');
        });

        it('rejects a reversed range and bad dates with the shared error shape', async () => {
            const reversed = await get('/metrics/overview?from=2025-12-31&to=2025-01-01').expect(
                400,
            );
            expect(reversed.body.error.code).toBe('VALIDATION_FAILED');
            const bad = await get('/metrics/overview?from=yesterday').expect(400);
            expect(bad.body.error.code).toBe('VALIDATION_FAILED');
            expect(bad.body.error.details).toBeDefined();
        });
    });

    describe('funnel', () => {
        it('counts how many leads reached each stage', async () => {
            const { body } = await get('/metrics/funnel').expect(200);
            expect(body.stages.map((s: { reached: number }) => s.reached)).toEqual([
                510, 391, 300, 235, 198, 160,
            ]);
            expect(body.stages[1].conversionFromPrevious).toBeCloseTo(391 / 510, 3);
            expect(body.stages[1].dropped).toBe(119);
        });

        it('explains losses and flags the fixable ones', async () => {
            const { body } = await get('/metrics/funnel').expect(200);
            expect(body.lost.total).toBe(288);
            expect(body.lost.fixable.count).toBe(76);
            // 8 real reasons, plus 14 lost leads the source file gave no reason for
            expect(body.lost.byReason).toHaveLength(9);
            expect(
                body.lost.byReason.find((r: { reason: string }) => r.reason === 'Unknown').count,
            ).toBe(14);
            const stageTotal = body.lost.byStage.reduce(
                (n: number, s: { count: number }) => n + s.count,
                0,
            );
            expect(stageTotal).toBe(288);
        });
    });

    describe('reps', () => {
        it('lists sales officers, best revenue first, with the group rate', async () => {
            const { body } = await get('/metrics/reps').expect(200);
            expect(body.items).toHaveLength(25);
            expect(body.groupConversion).toBeCloseTo(160 / 510, 3);
            const revenue = body.items.map((r: { revenue: number }) => r.revenue);
            expect(revenue).toEqual([...revenue].sort((a: number, b: number) => b - a));
            expect(body.items.reduce((n: number, r: { units: number }) => n + r.units, 0)).toBe(
                160,
            );
        });

        it('filters to one branch', async () => {
            const { body } = await get('/metrics/reps?branchId=B3').expect(200);
            expect(body.items).toHaveLength(5);
            expect(body.items.every((r: { branchId: string }) => r.branchId === 'B3')).toBe(true);
        });
    });

    describe('rank and compare', () => {
        it('ranks branches best first, and the parts add up to the whole', async () => {
            const { body } = await get('/metrics/rank?dimension=branch&metric=revenue').expect(200);
            const values = body.rows.map((r: { value: number }) => r.value);
            expect(values).toEqual([...values].sort((a, b) => b - a));
            expect(body.rows).toHaveLength(5);
            const sum = body.rows.reduce((n: number, r: { revenue: number }) => n + r.revenue, 0);
            expect(sum).toBe(body.groupValue);
        });

        it('keeps small samples out of a conversion ranking, and ranks days with the fastest first', async () => {
            const reps = (
                await get('/metrics/rank?dimension=rep&metric=conversion&from=2025-12-01').expect(
                    200,
                )
            ).body;
            const flags = reps.rows.map((r: { eligible: boolean }) => r.eligible);
            expect(flags).toEqual([...flags].sort((a, b) => Number(b) - Number(a)));
            expect(reps.rows.some((r: { eligible: boolean }) => !r.eligible)).toBe(true);

            const days = (await get('/metrics/rank?dimension=branch&metric=avgDays').expect(200))
                .body;
            const d = days.rows.map((r: { value: number }) => r.value);
            expect(d).toEqual([...d].sort((a, b) => a - b));
        });

        it('compares two periods and says so when the earlier one has no data', async () => {
            const dec = 'aFrom=2025-12-01&aTo=2025-12-31';
            const nov = (
                await get(
                    `/metrics/compare?dimension=branch&metric=revenue&${dec}&bFrom=2025-11-01&bTo=2025-11-30`,
                ).expect(200)
            ).body;
            expect(nov.rows.length).toBeGreaterThan(0);
            expect(nov.totals.deltaPct).not.toBeNull();

            const lastYear = (
                await get(
                    `/metrics/compare?dimension=branch&metric=revenue&${dec}&bFrom=2024-12-01&bTo=2024-12-31`,
                ).expect(200)
            ).body;
            expect(lastYear.totals.b).toBe(0);
            expect(lastYear.totals.deltaPct).toBeNull();
        });

        it('rejects a period that ends before it starts', async () => {
            await get(
                '/metrics/compare?aFrom=2025-12-31&aTo=2025-12-01&bFrom=2025-11-01&bTo=2025-11-30',
            ).expect(400);
        });
    });

    describe('overview story', () => {
        it('adds month pacing, a cumulative line, gap drivers and rupee leaks', async () => {
            const { body } = await get(
                '/metrics/overview?from=2025-12-01&to=2025-12-31&asOf=2025-12-31',
            ).expect(200);
            expect(body.pacing.totalDays).toBe(31);
            expect(body.pacing.elapsedDays).toBe(31);
            expect(body.cumulative).toHaveLength(31);
            const last = body.cumulative[30];
            expect(last.revenue).toBeCloseTo(body.kpis.revenue.value, 0);
            expect(last.target).toBeCloseTo(body.kpis.revenue.target, 0);
            expect(
                body.drivers.volume + body.drivers.conversion + body.drivers.dealValue,
            ).toBeCloseTo(body.drivers.total, 0);
            expect(body.leaks.map((l: { key: string }) => l.key)).toEqual([
                'uncontacted',
                'goingCold',
                'fixableLosses',
                'conversionGap',
            ]);
            expect(body.leaks[1].value).toBe(body.pipeline.staleValue);
        });

        it('has no pacing when the range spans months', async () => {
            const { body } = await get('/metrics/overview').expect(200);
            expect(body.pacing).toBeNull();
        });
    });

    describe('rules from settings', () => {
        const put = (body: object) =>
            request(app.getHttpServer()).put(api('/settings')).send(body).expect(200);
        afterEach(async () => {
            await request(app.getHttpServer()).post(api('/settings/reset/rules')).expect(201);
        });

        it('relative mode ranks branches instead of judging them against targets', async () => {
            const before = (await get('/metrics/overview').expect(200)).body.branches;
            expect(new Set(before.map((b: { status: string }) => b.status))).toEqual(
                new Set(['bad']),
            );

            const rules = (await get('/settings').expect(200)).body.rules;
            await put({ rules: { ...rules, healthMode: 'relative' } });
            const after = (await get('/metrics/overview').expect(200)).body;
            const statuses = after.branches.map((b: { status: string }) => b.status);
            expect(statuses).toEqual(expect.arrayContaining(['good', 'bad']));
            expect(after.headline.key).not.toBe('headline.behindTarget');
        });

        it('a looser threshold changes the status of the same numbers', async () => {
            const rules = (await get('/settings').expect(200)).body.rules;
            await put({ rules: { ...rules, health: { good: 0.3, warn: 0.05 } } });
            const { body } = await get('/metrics/overview').expect(200);
            expect(body.kpis.revenue.status).not.toBe('bad');
        });
    });
});
