import { describe, expect, it } from 'vitest';
import { addMonths } from '@/shared/dates';
import { comparePeriods } from './periods';

describe('comparePeriods', () => {
    it('sets month-to-date against the same stretch of the month before', () => {
        expect(comparePeriods('monthOnMonth', '2025-12-15')).toEqual({
            a: { from: '2025-12-01', to: '2025-12-15' },
            b: { from: '2025-11-01', to: '2025-11-15' },
        });
    });

    it('shifts a whole year for year on year, and clamps the end of a short month', () => {
        expect(comparePeriods('yearOnYear', '2025-12-31').b).toEqual({
            from: '2024-12-01',
            to: '2024-12-31',
        });
        expect(addMonths('2025-03-31', -1)).toBe('2025-02-28');
        expect(addMonths('2024-03-31', -1)).toBe('2024-02-29');
    });

    it('compares 30 days with the 30 before', () => {
        expect(comparePeriods('last30', '2025-12-31')).toEqual({
            a: { from: '2025-12-02', to: '2025-12-31' },
            b: { from: '2025-11-02', to: '2025-12-01' },
        });
    });
});
