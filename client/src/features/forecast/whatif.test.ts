import { describe, expect, it } from 'vitest';
import { scenario } from './whatif';

describe('what-if scenario', () => {
    it('adds the revenue won back and the revenue from converting more leads', () => {
        const r = scenario({
            fixableValue30d: 10_000_000,
            winBack: 0.25,
            leads30d: 100,
            liftPoints: 2,
            revenuePerCar: 3_000_000,
        });
        expect(r.fromWinBack).toBe(2_500_000);
        expect(r.fromConversion).toBe(6_000_000);
        expect(r.total).toBe(8_500_000);
    });

    it('is zero when nothing is changed', () => {
        const r = scenario({
            fixableValue30d: 5,
            winBack: 0,
            leads30d: 5,
            liftPoints: 0,
            revenuePerCar: 5,
        });
        expect(r.total).toBe(0);
    });
});
