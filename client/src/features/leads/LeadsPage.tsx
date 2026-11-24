import { Download, Search, Users } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/design-system/components/Button';
import { Card } from '@/design-system/components/Card';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { Select } from '@/design-system/components/Select';
import { Skeleton } from '@/design-system/components/Skeleton';
import { FilterBar } from '@/features/filters/FilterBar';
import { useLeads, useStartExport } from '@/shared/api/hooks';
import { RangePreset } from '@/shared/filters/filters';
import { useDashboardQuery } from '@/shared/filters/useDashboardQuery';
import { formatNumber } from '@/shared/format';
import { useDebounced } from '@/shared/hooks/useDebounced';
import { LeadsTable, type Sort, type SortKey } from './LeadsTable';

const STATUSES = [
    'new',
    'contacted',
    'test_drive',
    'negotiation',
    'order_placed',
    'delivered',
    'lost',
];

/** Every lead, searchable and filterable, loaded as you scroll. Select rows or everything that matches, then export. */
export function LeadsPage() {
    const { t } = useTranslation();
    const query = useDashboardQuery({ defaultPreset: RangePreset.All });
    const [search, setSearch] = useSearchParams();
    const urlQ = search.get('q') ?? '';
    const status = search.get('status') ?? '';
    const [text, setText] = useState(urlQ);
    const debounced = useDebounced(text.trim(), 300);
    const [sort, setSort] = useState<Sort>({ key: 'createdAt', dir: 'desc' });

    // the box types freely; the address changes once typing pauses
    useEffect(() => {
        if (debounced === urlQ) return;
        const next = new URLSearchParams(search);
        if (debounced) next.set('q', debounced);
        else next.delete('q');
        setSearch(next, { replace: true });
    }, [debounced, urlQ, search, setSearch]);

    const filters = useMemo(() => {
        const p = query.params;
        const out: Record<string, string> = {};
        for (const k of ['from', 'to', 'branchId', 'source', 'model'] as const) {
            if (p[k]) out[k] = p[k] as string;
        }
        if (urlQ) out.q = urlQ;
        if (status) out.status = status;
        return out;
    }, [query.params, urlQ, status]);

    const leads = useLeads({ ...filters, sort: sort.key, dir: sort.dir }, query.ready);
    const loaded = useMemo(() => leads.data?.pages.flatMap((p) => p.items) ?? [], [leads.data]);
    const total = leads.data?.pages[0]?.total ?? 0;

    // selection belongs to one set of filters: choosing another resets it
    const filterKey = JSON.stringify(filters);
    const [selection, setSelection] = useState({
        key: filterKey,
        ids: new Set<string>(),
        all: false,
    });
    const current =
        selection.key === filterKey
            ? selection
            : { key: filterKey, ids: new Set<string>(), all: false };
    const set = (ids: Set<string>, all = false) => setSelection({ key: filterKey, ids, all });

    const allLoadedSelected = loaded.length > 0 && loaded.every((l) => current.ids.has(l.id));
    const exporter = useStartExport();
    const selectedCount = current.all ? total : current.ids.size;

    const exportAs = (format: 'xlsx' | 'json') =>
        exporter.mutate({
            format,
            filters,
            ids: current.all || current.ids.size === 0 ? undefined : [...current.ids],
        });

    // load the next page when the end of the list scrolls into view
    const sentinel = useRef<HTMLDivElement>(null);
    const { hasNextPage, isFetchingNextPage, fetchNextPage } = leads;
    useEffect(() => {
        const el = sentinel.current;
        if (!el || !hasNextPage || typeof IntersectionObserver === 'undefined') return;
        const io = new IntersectionObserver(
            (entries) => entries[0].isIntersecting && !isFetchingNextPage && void fetchNextPage(),
            { rootMargin: '200px' },
        );
        io.observe(el);
        return () => io.disconnect();
    }, [hasNextPage, isFetchingNextPage, fetchNextPage, loaded.length]);

    const onSort = (key: SortKey) =>
        setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }));

    return (
        <div className="flex flex-col gap-4">
            <div>
                <h1 className="text-xl font-semibold">{t('leads.title')}</h1>
                <p className="text-muted">{t('leads.subtitle')}</p>
            </div>

            <div className="flex flex-wrap items-end gap-3">
                <FilterBar query={query} />
                <div className="w-44">
                    <Select
                        label={t('leads.col.status')}
                        allLabel={t('leads.allStatuses')}
                        options={STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) }))}
                        value={status}
                        onChange={(v) => {
                            const next = new URLSearchParams(search);
                            if (v) next.set('status', v);
                            else next.delete('status');
                            setSearch(next, { replace: true });
                        }}
                    />
                </div>
                <label className="relative flex min-w-48 flex-1 flex-col gap-1 text-xs font-medium text-muted">
                    {t('leads.search')}
                    <Search size={16} aria-hidden className="absolute bottom-2.5 left-2.5" />
                    <input
                        type="search"
                        value={text}
                        placeholder={t('leads.searchHint')}
                        onChange={(e) => setText(e.target.value)}
                        className="h-9 rounded-md border border-line bg-surface pl-8 pr-2 text-sm font-normal text-fg"
                    />
                </label>
            </div>

            {leads.isError ? (
                <ErrorState error={leads.error} onRetry={() => leads.refetch()} />
            ) : !leads.data ? (
                <Skeleton className="h-96 w-full" />
            ) : total === 0 ? (
                <EmptyState icon={Users} title={t('leads.empty')} hint={t('leads.emptyHint')} />
            ) : (
                <Card className="p-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
                        <p className="text-sm" role="status">
                            {selectedCount > 0
                                ? t('leads.selected', {
                                      count: selectedCount,
                                      formatted: formatNumber(selectedCount),
                                  })
                                : t('leads.showing', {
                                      shown: formatNumber(loaded.length),
                                      total: formatNumber(total),
                                  })}
                        </p>
                        <div className="flex flex-wrap gap-2">
                            <Button loading={exporter.isPending} onClick={() => exportAs('xlsx')}>
                                <Download size={16} aria-hidden />
                                {selectedCount > 0
                                    ? t('leads.exportSelected')
                                    : t('leads.exportAll')}
                            </Button>
                            <Button loading={exporter.isPending} onClick={() => exportAs('json')}>
                                JSON
                            </Button>
                        </div>
                    </div>

                    {allLoadedSelected && !current.all && total > loaded.length && (
                        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-accent-soft px-4 py-2 text-sm">
                            {t('leads.loadedSelected', { count: loaded.length })}
                            <Button variant="ghost" onClick={() => set(current.ids, true)}>
                                {t('leads.selectAllMatching', { total: formatNumber(total) })}
                            </Button>
                        </div>
                    )}
                    {current.all && (
                        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-accent-soft px-4 py-2 text-sm">
                            {t('leads.allMatchingSelected', { total: formatNumber(total) })}
                            <Button variant="ghost" onClick={() => set(new Set())}>
                                {t('leads.clear')}
                            </Button>
                        </div>
                    )}

                    <LeadsTable
                        leads={loaded}
                        selected={current.all ? new Set(loaded.map((l) => l.id)) : current.ids}
                        allSelected={allLoadedSelected || current.all}
                        sort={sort}
                        onSort={onSort}
                        onToggle={(id) => {
                            const ids = new Set(current.ids);
                            if (!ids.delete(id)) ids.add(id);
                            set(ids);
                        }}
                        onToggleAll={() =>
                            set(
                                allLoadedSelected || current.all
                                    ? new Set()
                                    : new Set(loaded.map((l) => l.id)),
                            )
                        }
                    />

                    <div ref={sentinel} className="flex justify-center p-4">
                        {leads.hasNextPage ? (
                            <Button
                                loading={leads.isFetchingNextPage}
                                onClick={() => leads.fetchNextPage()}
                            >
                                {t('leads.loadMore')}
                            </Button>
                        ) : (
                            <span className="text-sm text-muted">{t('leads.end')}</span>
                        )}
                    </div>
                </Card>
            )}
        </div>
    );
}
