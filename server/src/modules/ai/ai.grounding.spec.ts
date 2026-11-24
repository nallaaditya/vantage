import { unverifiedFigures } from './ai.grounding';

const facts = JSON.stringify({
    conversion: '7.6%',
    revenue: '₹38.9 Cr',
    leads: 79,
    rupees: '1,25,000',
});

describe('grounding check', () => {
    it('accepts figures that appear in the facts, however they are formatted', () => {
        expect(
            unverifiedFigures(
                'Conversion is 7.6% from 79 leads; revenue ₹38.9 Cr; ₹125000 deal.',
                facts,
            ),
        ).toEqual([]);
    });

    it('flags a figure the facts do not contain', () => {
        expect(unverifiedFigures('It would sell 23 more cars, or 48.2% better.', facts)).toEqual([
            '23',
            '48.2',
        ]);
    });

    it('ignores small whole numbers used as words', () => {
        expect(unverifiedFigures('Three of the 5 branches, top 3 actions.', facts)).toEqual([]);
    });
});
