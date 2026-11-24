import {
    addDays,
    daysInMonth,
    diffDays,
    monthsInRange,
    previousRange,
    prorateTargets,
    rangeDays,
} from './dates';

describe('dates', () => {
    it('adds and diffs days across month and year ends', () => {
        expect(addDays('2025-12-31', 1)).toBe('2026-01-01');
        expect(addDays('2025-03-01', -1)).toBe('2025-02-28');
        expect(diffDays('2025-06-01', '2025-12-31')).toBe(213);
    });

    it('counts both ends of a range', () => {
        expect(rangeDays({ from: '2025-12-01', to: '2025-12-31' })).toBe(31);
    });

    it('builds the previous range of equal length', () => {
        expect(previousRange({ from: '2025-12-01', to: '2025-12-31' })).toEqual({
            from: '2025-10-31',
            to: '2025-11-30',
        });
    });

    it('knows month lengths, including February', () => {
        expect(daysInMonth('2025-02-01')).toBe(28);
        expect(daysInMonth('2024-02-01')).toBe(29);
        expect(daysInMonth('2025-12-01')).toBe(31);
    });

    it('lists the months a range touches', () => {
        expect(monthsInRange({ from: '2025-11-20', to: '2026-01-05' })).toEqual([
            '2025-11-01',
            '2025-12-01',
            '2026-01-01',
        ]);
    });
});

describe('prorateTargets', () => {
    const targets = [
        { month: '2025-06-01', units: 30, revenue: 3_000_000 },
        { month: '2025-07-01', units: 31, revenue: 6_200_000 },
    ];

    it('counts whole months fully', () => {
        expect(prorateTargets(targets, { from: '2025-06-01', to: '2025-07-31' })).toEqual({
            units: 61,
            revenue: 9_200_000,
        });
    });

    it('counts half a month as half the target', () => {
        // June has 30 days: 15 of them is half
        expect(prorateTargets(targets, { from: '2025-06-01', to: '2025-06-15' })).toEqual({
            units: 15,
            revenue: 1_500_000,
        });
    });

    it('ignores months outside the range', () => {
        expect(prorateTargets(targets, { from: '2025-08-01', to: '2025-08-31' })).toEqual({
            units: 0,
            revenue: 0,
        });
    });
});
