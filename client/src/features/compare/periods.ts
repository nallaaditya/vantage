import { addDays, addMonths, monthStart } from '@/shared/dates';

export type ComparePreset = 'monthOnMonth' | 'yearOnYear' | 'last30' | 'custom';
export interface Period {
    from: string;
    to: string;
}
export interface ComparePeriods {
    a: Period;
    b: Period;
}

/** The two periods to set side by side. A is the recent one; B is what it is judged against. */
export function comparePeriods(
    preset: ComparePreset,
    asOf: string,
    custom?: Partial<ComparePeriods>,
): ComparePeriods {
    const monthToDate = { from: monthStart(asOf), to: asOf };
    switch (preset) {
        case 'monthOnMonth':
            return {
                a: monthToDate,
                b: { from: addMonths(monthToDate.from, -1), to: addMonths(asOf, -1) },
            };
        case 'yearOnYear':
            return {
                a: monthToDate,
                b: { from: addMonths(monthToDate.from, -12), to: addMonths(asOf, -12) },
            };
        case 'last30':
            return {
                a: { from: addDays(asOf, -29), to: asOf },
                b: { from: addDays(asOf, -59), to: addDays(asOf, -30) },
            };
        default:
            return {
                a: custom?.a ?? monthToDate,
                b: custom?.b ?? { from: addMonths(monthToDate.from, -1), to: addMonths(asOf, -1) },
            };
    }
}
