import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/design-system/components/Button';
import { Card, CardHeader } from '@/design-system/components/Card';
import { ErrorState } from '@/design-system/components/ErrorState';
import { Select } from '@/design-system/components/Select';
import { Skeleton } from '@/design-system/components/Skeleton';
import {
    useMeta,
    useReportCatalog,
    useReportPreview,
    useReports,
    useSaveReport,
} from '@/shared/api/hooks';
import type { ReportConfig } from '@/shared/api/types';
import { useDebounced } from '@/shared/hooks/useDebounced';
import { ReportChart } from './ReportChart';

type Measure = ReportConfig['measures'][number];

const START: ReportConfig = {
    chart: 'bar',
    dimension: 'branch',
    measures: [{ field: 'dealValue', aggregate: 'sum' }],
    filters: {},
    sort: { by: 'value', dir: 'desc' },
    limit: 20,
};
const STATUSES = [
    'new',
    'contacted',
    'test_drive',
    'negotiation',
    'order_placed',
    'delivered',
    'lost',
];
const input = 'h-9 rounded-md border border-line bg-surface px-2 text-sm text-fg';

/** Pick what to draw, what to group by and what to calculate; the preview updates as you go. */
export function ReportBuilder() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { id } = useParams();
    const catalog = useReportCatalog();
    const reports = useReports();
    const meta = useMeta();
    const save = useSaveReport(id);

    const existing = id ? reports.data?.items.find((r) => r.id === id) : undefined;
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [config, setConfig] = useState<ReportConfig>(START);
    const [pinned, setPinned] = useState(false);
    const [loaded, setLoaded] = useState(!id);

    useEffect(() => {
        if (existing && !loaded) {
            setName(existing.name);
            setDescription(existing.description ?? '');
            setConfig(existing.config);
            setPinned(existing.showOnDashboard);
            setLoaded(true);
        }
    }, [existing, loaded]);

    const aggregatesOf = (field: string) =>
        catalog.data?.fields.find((f) => f.id === field)?.aggregates ?? [];
    const setMeasure = (i: number, patch: Partial<Measure>) =>
        setConfig({
            ...config,
            measures: config.measures.map((m, j) => {
                if (j !== i) return m;
                const next = { ...m, ...patch };
                // a field change may leave an aggregate that field does not offer
                const ok = aggregatesOf(next.field);
                return ok.includes(next.aggregate)
                    ? next
                    : { ...next, aggregate: ok[0] ?? next.aggregate };
            }),
        });
    const setFilter = (patch: Partial<ReportConfig['filters']>) =>
        setConfig({ ...config, filters: { ...config.filters, ...patch } });

    const ready = config.chart !== 'scatter' || config.measures.length >= 2;
    const debounced = useDebounced(config, 400);
    const preview = useReportPreview(ready && loaded ? debounced : null);
    const valid = name.trim().length > 0 && ready;

    const previewConfig = useMemo(() => debounced, [debounced]);
    const options = (values: readonly string[], prefix: string) =>
        values.map((v) => ({ value: v, label: t(`${prefix}.${v}`) }));

    if (catalog.isError)
        return <ErrorState error={catalog.error} onRetry={() => catalog.refetch()} />;
    if (!catalog.data) return <Skeleton className="h-96 w-full" />;

    return (
        <div className="flex flex-col gap-4">
            <div>
                <h1 className="text-xl font-semibold">
                    {id ? t('reports.edit') : t('reports.new')}
                </h1>
                <p className="text-muted">{t('reports.builderSubtitle')}</p>
            </div>
            <div className="grid gap-4 xl:grid-cols-3">
                <Card className="flex flex-col gap-4 xl:col-span-1">
                    <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                        {t('reports.name')}
                        <input
                            value={name}
                            maxLength={80}
                            onChange={(e) => setName(e.target.value)}
                            className={`${input} w-full`}
                        />
                    </label>
                    <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                        {t('reports.description')}
                        <input
                            value={description}
                            maxLength={300}
                            onChange={(e) => setDescription(e.target.value)}
                            className={`${input} w-full`}
                        />
                    </label>
                    <Select
                        label={t('reports.chart')}
                        value={config.chart}
                        options={options(catalog.data.charts, 'reports.chartType')}
                        onChange={(v) =>
                            setConfig({ ...config, chart: v as ReportConfig['chart'] })
                        }
                    />
                    <Select
                        label={t('reports.groupBy')}
                        value={config.dimension}
                        options={options(catalog.data.dimensions, 'reports.dimension')}
                        onChange={(v) =>
                            setConfig({ ...config, dimension: v as ReportConfig['dimension'] })
                        }
                    />

                    <div className="flex flex-col gap-2">
                        <p className="text-xs font-medium text-muted">{t('reports.measures')}</p>
                        {config.measures.map((m, i) => (
                            <div key={i} className="flex flex-wrap items-end gap-2">
                                <Select
                                    label={t('reports.fieldLabel')}
                                    value={m.field}
                                    options={catalog.data.fields.map((f) => ({
                                        value: f.id,
                                        label: t(`reports.field.${f.id}`),
                                    }))}
                                    onChange={(v) =>
                                        setMeasure(i, { field: v as Measure['field'] })
                                    }
                                />
                                <Select
                                    label={t('reports.aggregateLabel')}
                                    value={m.aggregate}
                                    options={aggregatesOf(m.field).map((a) => ({
                                        value: a,
                                        label: t(`reports.aggregate.${a}`),
                                    }))}
                                    onChange={(v) =>
                                        setMeasure(i, { aggregate: v as Measure['aggregate'] })
                                    }
                                />
                                {config.measures.length > 1 && (
                                    <button
                                        type="button"
                                        aria-label={t('reports.removeMeasure')}
                                        onClick={() =>
                                            setConfig({
                                                ...config,
                                                measures: config.measures.filter((_, j) => j !== i),
                                            })
                                        }
                                        className="h-9 rounded-md p-2 text-muted hover:text-bad"
                                    >
                                        <Trash2 size={16} aria-hidden />
                                    </button>
                                )}
                            </div>
                        ))}
                        {config.measures.length < 3 && (
                            <Button
                                onClick={() =>
                                    setConfig({
                                        ...config,
                                        measures: [
                                            ...config.measures,
                                            { field: 'leads', aggregate: 'count' },
                                        ],
                                    })
                                }
                            >
                                <Plus size={14} aria-hidden /> {t('reports.addMeasure')}
                            </Button>
                        )}
                        {config.chart === 'scatter' && config.measures.length < 2 && (
                            <p className="text-xs text-bad">{t('reports.scatterNeedsTwo')}</p>
                        )}
                    </div>

                    <div className="flex flex-col gap-2">
                        <p className="text-xs font-medium text-muted">{t('reports.filters')}</p>
                        <div className="flex flex-wrap gap-2">
                            <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                                {t('filters.from')}
                                <input
                                    type="date"
                                    value={config.filters.from ?? ''}
                                    onChange={(e) =>
                                        setFilter({ from: e.target.value || undefined })
                                    }
                                    className={input}
                                />
                            </label>
                            <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                                {t('filters.to')}
                                <input
                                    type="date"
                                    value={config.filters.to ?? ''}
                                    onChange={(e) => setFilter({ to: e.target.value || undefined })}
                                    className={input}
                                />
                            </label>
                        </div>
                        <Select
                            label={t('filters.branch')}
                            value={config.filters.branchId ?? ''}
                            allLabel={t('filters.allBranches')}
                            options={(meta.data?.branches ?? []).map((b) => ({
                                value: b.id,
                                label: b.name,
                            }))}
                            onChange={(v) => setFilter({ branchId: v || undefined })}
                        />
                        <Select
                            label={t('filters.source')}
                            value={config.filters.source ?? ''}
                            allLabel={t('filters.allSources')}
                            options={(meta.data?.sources ?? []).map((s) => ({
                                value: s,
                                label: s,
                            }))}
                            onChange={(v) => setFilter({ source: v || undefined })}
                        />
                        <Select
                            label={t('reports.status')}
                            value={config.filters.statuses?.[0] ?? ''}
                            allLabel={t('reports.anyStatus')}
                            options={STATUSES.map((s) => ({
                                value: s,
                                label: t(`status.${s}`, s),
                            }))}
                            onChange={(v) =>
                                setFilter({
                                    statuses: v
                                        ? [
                                              v as NonNullable<
                                                  ReportConfig['filters']['statuses']
                                              >[number],
                                          ]
                                        : undefined,
                                })
                            }
                        />
                    </div>

                    <div className="flex flex-wrap items-end gap-2">
                        <Select
                            label={t('reports.sortBy')}
                            value={config.sort.by}
                            options={options(['value', 'label'], 'reports.sort')}
                            onChange={(v) =>
                                setConfig({
                                    ...config,
                                    sort: { ...config.sort, by: v as 'label' | 'value' },
                                })
                            }
                        />
                        <Select
                            label={t('reports.order')}
                            value={config.sort.dir}
                            options={options(['desc', 'asc'], 'reports.dir')}
                            onChange={(v) =>
                                setConfig({
                                    ...config,
                                    sort: { ...config.sort, dir: v as 'asc' | 'desc' },
                                })
                            }
                        />
                        <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                            {t('reports.limit')}
                            <input
                                type="number"
                                min={1}
                                max={100}
                                value={config.limit}
                                onChange={(e) =>
                                    setConfig({
                                        ...config,
                                        limit: Math.min(
                                            100,
                                            Math.max(1, Number(e.target.value) || 1),
                                        ),
                                    })
                                }
                                className={`${input} w-20`}
                            />
                        </label>
                    </div>

                    <label className="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            checked={pinned}
                            onChange={(e) => setPinned(e.target.checked)}
                        />
                        {t('reports.showOnDashboard')}
                    </label>

                    <div className="flex gap-2">
                        <Button
                            variant="primary"
                            disabled={!valid}
                            loading={save.isPending}
                            onClick={() =>
                                save.mutate(
                                    {
                                        name: name.trim(),
                                        description: description.trim() || null,
                                        config,
                                        showOnDashboard: pinned,
                                    },
                                    { onSuccess: () => navigate('/reports') },
                                )
                            }
                        >
                            {t('settings.save')}
                        </Button>
                        <Button onClick={() => navigate('/reports')}>{t('reports.cancel')}</Button>
                    </div>
                </Card>

                <Card className="xl:col-span-2">
                    <CardHeader
                        title={t('reports.preview')}
                        subtitle={name || t('reports.untitled')}
                    />
                    {preview.isError ? (
                        <ErrorState error={preview.error} onRetry={() => preview.refetch()} />
                    ) : !ready ? (
                        <p className="text-sm text-muted">{t('reports.scatterNeedsTwo')}</p>
                    ) : (
                        <ReportChart
                            title={name || t('reports.untitled')}
                            config={previewConfig}
                            result={preview.data}
                            height={360}
                        />
                    )}
                </Card>
            </div>
        </div>
    );
}
