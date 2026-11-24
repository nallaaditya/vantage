import { InsightType, Severity } from '../../shared/enums/insight.enum';
import { missedSalesValue, rankInsights, severityForValue } from './insights.rules';

describe('insights.rules', () => {
    it('grades severity by rupees at stake', () => {
        expect(severityForValue(25_000_000)).toBe(Severity.High);
        expect(severityForValue(10_000_000)).toBe(Severity.High);
        expect(severityForValue(4_000_000)).toBe(Severity.Medium);
        expect(severityForValue(500_000)).toBe(Severity.Low);
    });

    it('ranks by urgency first, then rupees', () => {
        const ranked = rankInsights([
            { id: 'a', type: InsightType.FixableLosses, valueAtStake: 900 },
            { id: 'b', type: InsightType.StaleLeads, valueAtStake: 100 },
            { id: 'c', type: InsightType.StaleLeads, valueAtStake: 500 },
            { id: 'd', type: InsightType.LaggingBranch, valueAtStake: 10 },
            { id: 'e', type: InsightType.BehindTarget, valueAtStake: 99999 },
        ]);
        expect(ranked.map((r) => r.id)).toEqual(['d', 'c', 'b', 'a', 'e']);
    });

    it('values missed sales at the group rate, never below zero', () => {
        // 79 leads at a 31% group rate would give about 24 cars; 6 were sold, so 18 were missed
        const lost = missedSalesValue(79, 6 / 79, 0.3137, 2_430_000);
        expect(lost.missedUnits).toBe(19);
        expect(lost.value).toBe(19 * 2_430_000);
        expect(missedSalesValue(50, 0.5, 0.3, 1_000_000)).toEqual({ missedUnits: 0, value: 0 });
    });
});
