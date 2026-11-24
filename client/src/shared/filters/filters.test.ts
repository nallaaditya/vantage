import {
    Filters,
    RangePreset,
    filtersFromSearch,
    filtersToSearch,
    resolveRange,
    toApiParams,
} from './filters';

const bounds = { minDate: '2025-06-01', asOf: '2025-12-31' };

describe('filters', () => {
    it('resolves presets relative to the last day of data', () => {
        expect(resolveRange({ preset: RangePreset.Last30 }, bounds)).toEqual({
            from: '2025-12-02',
            to: '2025-12-31',
        });
        expect(resolveRange({ preset: RangePreset.Month }, bounds)).toEqual({
            from: '2025-12-01',
            to: '2025-12-31',
        });
        expect(resolveRange({ preset: RangePreset.Last90 }, bounds).from).toBe('2025-10-03');
    });

    it('leaves "all" to the API defaults and passes custom dates through', () => {
        expect(resolveRange({ preset: RangePreset.All }, bounds)).toEqual({});
        expect(
            resolveRange(
                { preset: RangePreset.Custom, from: '2025-07-01', to: '2025-07-31' },
                bounds,
            ),
        ).toEqual({ from: '2025-07-01', to: '2025-07-31' });
    });

    it('builds API params with the drill-down scope', () => {
        const f: Filters = { preset: RangePreset.Month, branchId: 'B3', source: 'walk_in' };
        expect(toApiParams(f, bounds, { repId: 'SR16' })).toEqual({
            from: '2025-12-01',
            to: '2025-12-31',
            branchId: 'B3',
            repId: 'SR16',
            source: 'walk_in',
            model: undefined,
        });
    });

    it('round-trips through the URL and ignores unknown presets', () => {
        const f: Filters = { preset: RangePreset.Last90, branchId: 'B2', model: 'Fortuner' };
        expect(filtersFromSearch(filtersToSearch(f))).toMatchObject(f);
        expect(filtersFromSearch(new URLSearchParams('range=nonsense')).preset).toBe(
            RangePreset.Month,
        );
        expect(filtersToSearch({ preset: RangePreset.Month }).toString()).toBe('');
        expect(filtersToSearch({ preset: RangePreset.All }).toString()).toBe('range=all');
        expect(filtersFromSearch(new URLSearchParams('range=all')).preset).toBe(RangePreset.All);
    });
});
