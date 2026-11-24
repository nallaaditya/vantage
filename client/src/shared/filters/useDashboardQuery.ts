import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMeta } from '../api/hooks';
import {
    ApiParams,
    FILTER_KEYS,
    Filters,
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
export function useDashboardQuery(scope: { branchId?: string; repId?: string } = {}) {
    const [search, setSearch] = useSearchParams();
    const meta = useMeta();

    const filters = useMemo<Filters>(() => {
        const f = filtersFromSearch(search);
        return scope.branchId ? { ...f, branchId: scope.branchId } : f;
    }, [search, scope.branchId]);

    const setFilters = useCallback(
        (patch: Partial<Filters>) => {
            const next = filtersToSearch({ ...filtersFromSearch(search), ...patch });
            // keep any other parameters in the address; only the filter keys are replaced
            const merged = new URLSearchParams(search);
            for (const k of FILTER_KEYS) merged.delete(k);
            next.forEach((v, k) => merged.set(k, v));
            setSearch(merged, { replace: true });
        },
        [search, setSearch],
    );

    const bounds = useMemo(
        () => ({ minDate: meta.data?.minDate ?? null, asOf: meta.data?.asOf ?? null }),
        [meta.data],
    );

    const params = useMemo<ApiParams>(
        () => toApiParams(filters, bounds, { repId: scope.repId }),
        [filters, bounds, scope.repId],
    );

    return { filters, setFilters, params, meta, bounds, ready: meta.isSuccess };
}
