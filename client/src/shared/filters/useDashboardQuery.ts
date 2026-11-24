import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMeta, useSettings } from '../api/hooks';
import { DEFAULT_STALE_DAYS } from '@/config/metrics';
import {
    ApiParams,
    FILTER_KEYS,
    Filters,
    RangePreset,
    filtersFromSearch,
    filtersToSearch,
    toApiParams,
} from './filters';

/**
 * Shared by every dashboard screen: the filters from the address bar, the date bounds of the data,
 * and the API parameters to fetch with. `ready` turns true once the bounds are known, so relative
 * ranges such as "last 30 days" can be turned into dates.
 *
 * A drill-down screen passes its own scope (branch from the path, rep from the path).
 */
export function useDashboardQuery(
    scope: { branchId?: string; repId?: string; defaultPreset?: RangePreset } = {},
) {
    const fallback = scope.defaultPreset;
    const [search, setSearch] = useSearchParams();
    const meta = useMeta();
    const settings = useSettings();
    const { asOf, staleDays } = settings.data ?? { asOf: null, staleDays: DEFAULT_STALE_DAYS };

    const filters = useMemo<Filters>(() => {
        const f = filtersFromSearch(search, fallback);
        return scope.branchId ? { ...f, branchId: scope.branchId } : f;
    }, [search, scope.branchId, fallback]);

    const setFilters = useCallback(
        (patch: Partial<Filters>) => {
            const next = filtersToSearch(
                { ...filtersFromSearch(search, fallback), ...patch },
                fallback,
            );
            // keep any other parameters in the address; only the filter keys are replaced
            const merged = new URLSearchParams(search);
            for (const k of FILTER_KEYS) merged.delete(k);
            next.forEach((v, k) => merged.set(k, v));
            setSearch(merged, { replace: true });
        },
        [search, setSearch, fallback],
    );

    // Settings can move "today" earlier than the latest data, and change what counts as a stale lead
    const bounds = useMemo(
        () => ({ minDate: meta.data?.minDate ?? null, asOf: asOf ?? meta.data?.asOf ?? null }),
        [meta.data, asOf],
    );

    const params = useMemo<ApiParams>(
        () => ({
            ...toApiParams(filters, bounds, { repId: scope.repId }),
            asOf: asOf ?? undefined,
            staleDays: staleDays === DEFAULT_STALE_DAYS ? undefined : String(staleDays),
        }),
        [filters, bounds, scope.repId, asOf, staleDays],
    );

    return {
        filters,
        setFilters,
        params,
        meta,
        bounds,
        ready: meta.isSuccess && settings.isSuccess,
    };
}
