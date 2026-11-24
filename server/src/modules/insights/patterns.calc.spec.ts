import { calcRatio, concentratedLosses, confidenceFor, stepsForReason } from './patterns.calc';

describe('patterns.calc', () => {
    it('trusts a pattern more the more past deals it rests on', () => {
        expect(confidenceFor(25)).toBe('high');
        expect(confidenceFor(20)).toBe('high');
        expect(confidenceFor(12)).toBe('medium');
        expect(confidenceFor(5)).toBe('low');
    });

    it('matches the fix to the reason and reviews anything unfamiliar', () => {
        expect(stepsForReason('Financing not approved')[0]).toBe('altLenders');
        expect(stepsForReason('Better offer elsewhere')[0]).toBe('counterOffer');
        expect(stepsForReason('Something new')).toEqual(['reviewLosses', 'pairWithTop']);
    });

    it('has no ratio over nothing', () => {
        expect(calcRatio(1, 0)).toBeNull();
        expect(calcRatio(1, 4)).toBe(0.25);
    });

    describe('concentratedLosses', () => {
        const row = (branchId: string, reason: string, n: number) => ({
            branchId,
            branchName: branchId,
            reason,
            n,
            value: n * 1000,
        });

        it('flags a reason that dominates one branch but not the group', () => {
            const lost = [
                row('A', 'Financing not approved', 12),
                row('A', 'Budget constraints', 4),
                row('B', 'Financing not approved', 3),
                row('B', 'Budget constraints', 13),
                row('C', 'Financing not approved', 3),
                row('C', 'Budget constraints', 12),
            ];
            const found = concentratedLosses(lost);
            expect(found.map((f) => `${f.branchId}:${f.reason}`)).toEqual([
                'A:Financing not approved',
            ]);
            expect(found[0].share).toBeCloseTo(0.75);
            expect(found[0].groupShare).toBeCloseTo(18 / 47);
        });

        it('ignores small samples and reasons that are common everywhere', () => {
            expect(concentratedLosses([row('A', 'x', 4), row('B', 'y', 30)])).toEqual([]);
            expect(
                concentratedLosses([
                    row('A', 'x', 10),
                    row('A', 'y', 10),
                    row('B', 'x', 10),
                    row('B', 'y', 10),
                ]),
            ).toEqual([]);
        });
    });
});
