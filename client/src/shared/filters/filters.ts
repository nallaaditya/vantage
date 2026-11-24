import { addDays, monthStart } from '../dates';

export enum RangePreset {
    All = 'all',
    Last30 = '30d',
    Last90 = '90d',
    Month = 'month',
    Custom = 'custom',
}

export interface Filters {
    preset: RangePreset;
    from?: string;
    to?: string;
    branchId?: string;
    source?: string;
    model?: string;
}

export interface Bounds {
    minDate: string | null;
    /** Latest activity in the data. "Today" for every relative range. */
    asOf: string | null;
}

export const DEFAULT_FILTERS: Filters = { preset: RangePreset.Month };

/** Turns a preset into concrete dates relative to the data's last day. All = let the API default. */
export function resolveRange(f: Filters, bounds: Bounds): { from?: string; to?: string } {
    const { asOf } = bounds;
    if (!asOf) return {};
    switch (f.preset) {
        case RangePreset.Last30:
            return { from: addDays(asOf, -29), to: asOf };
        case RangePreset.Last90:
            return { from: addDays(asOf, -89), to: asOf };
        case RangePreset.Month:
            return { from: monthStart(asOf), to: asOf };
        case RangePreset.Custom:
            return { from: f.from, to: f.to };
        default:
            return {};
    }
}

export type ApiParams = Record<string, string | undefined>;

/** Query parameters for the metrics and insights endpoints. */
export function toApiParams(f: Filters, bounds: Bounds, scope: { repId?: string } = {}): ApiParams {
    return {
        ...resolveRange(f, bounds),
        branchId: f.branchId,
        repId: scope.repId,
        source: f.source,
        model: f.model,
    };
}

/** URL keys owned by the filters */
export const FILTER_KEYS = ['range', 'from', 'to', 'branch', 'source', 'model'] as const;

const PRESETS = new Set<string>(Object.values(RangePreset));

/** URL <-> filters. Keeping filters in the address makes any view linkable. */
export function filtersFromSearch(
    search: URLSearchParams,
    fallback: RangePreset = DEFAULT_FILTERS.preset,
): Filters {
    const range = search.get('range') ?? '';
    return {
        preset: PRESETS.has(range) ? (range as RangePreset) : fallback,
        from: search.get('from') ?? undefined,
        to: search.get('to') ?? undefined,
        branchId: search.get('branch') ?? undefined,
        source: search.get('source') ?? undefined,
        model: search.get('model') ?? undefined,
    };
}

export function filtersToSearch(
    f: Filters,
    fallback: RangePreset = DEFAULT_FILTERS.preset,
): URLSearchParams {
    const s = new URLSearchParams();
    if (f.preset !== fallback) s.set('range', f.preset);
    if (f.preset === RangePreset.Custom) {
        if (f.from) s.set('from', f.from);
        if (f.to) s.set('to', f.to);
    }
    if (f.branchId) s.set('branch', f.branchId);
    if (f.source) s.set('source', f.source);
    if (f.model) s.set('model', f.model);
    return s;
}
