import { describe, expect, it } from 'vitest';
import type { Rank } from '@/shared/api/types';
import { splitRank } from './rankOption';

const row = (key: string, value: number, eligible = true): Rank['rows'][number] => ({
    key,
    label: key,
    value,
    leads: 30,
    units: 5,
    revenue: 100,
    conversion: 0.2,
    avgDaysToDeliver: 10,
    eligible,
});

describe('splitRank', () => {
    it('takes the best N and the weakest M from those who can be ranked', () => {
        const rows = [
            row('a', 9),
            row('b', 8),
            row('c', 7),
            row('d', 6),
            row('e', 5),
            row('x', 1, false),
        ];
        const { top, bottom } = splitRank(rows, 2, 2);
        expect(top.map((r) => r.key)).toEqual(['a', 'b']);
        expect(bottom.map((r) => r.key)).toEqual(['d', 'e']);
    });

    it('never lists anyone twice when there are few people', () => {
        const { top, bottom } = splitRank([row('a', 3), row('b', 2), row('c', 1)], 2, 2);
        expect(top.map((r) => r.key)).toEqual(['a', 'b']);
        expect(bottom.map((r) => r.key)).toEqual(['c']);
    });
});
