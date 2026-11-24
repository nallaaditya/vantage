import { buildHeadline, deltaPct, healthFor, ratio, relativeHealth } from './metrics.calc';

describe('metrics.calc', () => {
    it('ratio and deltaPct never divide by zero', () => {
        expect(ratio(1, 0)).toBeNull();
        expect(ratio(null, 5)).toBeNull();
        expect(ratio(1, 4)).toBe(0.25);
        expect(deltaPct(120, 100)).toBe(20);
        expect(deltaPct(80, 100)).toBe(-20);
        expect(deltaPct(5, 0)).toBeNull();
    });

    it('maps attainment to health at the thresholds', () => {
        expect(healthFor(0.95)).toBe('good');
        expect(healthFor(0.9)).toBe('good');
        expect(healthFor(0.7)).toBe('warn');
        expect(healthFor(0.59)).toBe('bad');
        expect(healthFor(null)).toBe('neutral');
    });

    describe('buildHeadline', () => {
        const base = { revenueAttainment: 0.8, staleCount: 0 };

        it('names a branch converting far below the group', () => {
            const h = buildHeadline({
                ...base,
                groupConversion: 0.31,
                branches: [
                    { name: 'Lakeside', leads: 79, units: 6, conversion: 0.076 },
                    { name: 'Eastside', leads: 127, units: 47, conversion: 0.37 },
                ],
            });
            expect(h.key).toBe('headline.branchLagging');
            expect(h.params).toMatchObject({
                branch: 'Lakeside',
                conversion: 7.6,
                groupConversion: 31,
            });
        });

        it('ignores a small branch with too few leads to judge', () => {
            const h = buildHeadline({
                ...base,
                groupConversion: 0.31,
                branches: [{ name: 'Tiny', leads: 5, units: 0, conversion: 0 }],
            });
            expect(h.key).toBe('headline.onTrack');
        });

        it('falls back to target, then stale leads, then on track', () => {
            const none = { groupConversion: 0.3, branches: [] };
            expect(buildHeadline({ ...none, revenueAttainment: 0.12, staleCount: 3 }).key).toBe(
                'headline.behindTarget',
            );
            expect(buildHeadline({ ...none, revenueAttainment: 0.95, staleCount: 3 }).key).toBe(
                'headline.staleLeads',
            );
            expect(buildHeadline({ ...none, revenueAttainment: 0.95, staleCount: 0 }).key).toBe(
                'headline.onTrack',
            );
        });
    });

    describe('relativeHealth', () => {
        it('ranks thirds against each other and ignores missing values', () => {
            expect(relativeHealth([0.1, 0.5, 0.3, null, 0.2, 0.4])).toEqual([
                'bad',
                'good',
                'warn',
                'neutral',
                'bad',
                'good',
            ]);
            expect(relativeHealth([0.2])).toEqual(['neutral']);
            expect(relativeHealth([0.2, 0.1])).toEqual(['good', 'bad']);
        });
    });
});
