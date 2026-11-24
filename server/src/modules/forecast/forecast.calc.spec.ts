import { LeadStatus } from '../../shared/enums/lead.enum';
import { runRate, StageHistory, weightedPipeline } from './forecast.calc';

const hist = (reached: number, delivered: number): StageHistory => ({ reached, delivered });

describe('forecast maths', () => {
    const group = new Map([
        [LeadStatus.Negotiation, hist(100, 50)],
        [LeadStatus.OrderPlaced, hist(60, 54)],
    ]);

    it('weights each open stage by the chance a lead at that stage gets delivered', () => {
        const own = new Map<string, StageHistory>();
        const res = weightedPipeline(
            [
                { status: LeadStatus.Negotiation, count: 2, value: 1000 },
                { status: LeadStatus.OrderPlaced, count: 1, value: 1000 },
            ],
            own,
            group,
        );
        expect(res.value).toBeCloseTo(1000 * 0.5 + 1000 * 0.9);
        expect(res.basis).toBe('group');
    });

    it('prefers the branch own history once it has enough settled leads', () => {
        const own = new Map([[LeadStatus.Negotiation, hist(20, 2)]]);
        const res = weightedPipeline(
            [{ status: LeadStatus.Negotiation, count: 1, value: 1000 }],
            own,
            group,
        );
        expect(res.value).toBeCloseTo(100);
        expect(res.basis).toBe('own');
    });

    it('ignores a branch own rate built on too few leads', () => {
        const own = new Map([[LeadStatus.Negotiation, hist(3, 0)]]);
        expect(
            weightedPipeline(
                [{ status: LeadStatus.Negotiation, count: 1, value: 1000 }],
                own,
                group,
            ).value,
        ).toBeCloseTo(500);
    });

    it('turns a window of revenue into a 30-day run-rate', () => {
        expect(runRate(900, 90)).toBe(300);
        expect(runRate(900, 0)).toBe(0);
    });
});
