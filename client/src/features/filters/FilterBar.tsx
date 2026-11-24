import { useTranslation } from 'react-i18next';
import { Badge } from '@/design-system/components/Badge';
import { Select } from '@/design-system/components/Select';
import { formatDate } from '@/shared/format';
import { RangePreset } from '@/shared/filters/filters';
import type { useDashboardQuery } from '@/shared/filters/useDashboardQuery';
import { useSourceLabel } from '@/shared/labels';

type Query = ReturnType<typeof useDashboardQuery>;

/** Period, branch, source and model. Changing any of them updates the address, so views are linkable. */
export function FilterBar({ query, hideBranch = false }: { query: Query; hideBranch?: boolean }) {
    const { t } = useTranslation();
    const sourceLabel = useSourceLabel();
    const { filters, setFilters, meta } = query;

    const presets = [
        { value: RangePreset.All, label: t('filters.presetAll') },
        { value: RangePreset.Last30, label: t('filters.preset30d') },
        { value: RangePreset.Last90, label: t('filters.preset90d') },
        { value: RangePreset.Month, label: t('filters.presetMonth') },
        { value: RangePreset.Custom, label: t('filters.presetCustom') },
    ];

    return (
        <div className="flex flex-wrap items-end gap-3">
            <div className="w-40">
                <Select
                    label={t('filters.period')}
                    options={presets}
                    value={filters.preset}
                    onChange={(v) => setFilters({ preset: v as RangePreset })}
                />
            </div>
            {filters.preset === RangePreset.Custom && (
                <>
                    <DateField
                        label={t('filters.from')}
                        value={filters.from}
                        onChange={(v) => setFilters({ from: v })}
                    />
                    <DateField
                        label={t('filters.to')}
                        value={filters.to}
                        onChange={(v) => setFilters({ to: v })}
                    />
                </>
            )}
            {!hideBranch && (
                <div className="w-44">
                    <Select
                        label={t('filters.branch')}
                        allLabel={t('filters.allBranches')}
                        options={(meta.data?.branches ?? []).map((b) => ({
                            value: b.id,
                            label: b.name,
                        }))}
                        value={filters.branchId ?? ''}
                        onChange={(v) => setFilters({ branchId: v || undefined })}
                    />
                </div>
            )}
            <div className="w-40">
                <Select
                    label={t('filters.source')}
                    allLabel={t('filters.allSources')}
                    options={(meta.data?.sources ?? []).map((s) => ({
                        value: s,
                        label: sourceLabel(s),
                    }))}
                    value={filters.source ?? ''}
                    onChange={(v) => setFilters({ source: v || undefined })}
                />
            </div>
            <div className="w-44">
                <Select
                    label={t('filters.model')}
                    allLabel={t('filters.allModels')}
                    options={(meta.data?.models ?? []).map((m) => ({ value: m, label: m }))}
                    value={filters.model ?? ''}
                    onChange={(v) => setFilters({ model: v || undefined })}
                />
            </div>
            {meta.data?.asOf && (
                <div className="ml-auto pb-2">
                    <Badge tone="info">
                        {t('filters.asOf', { date: formatDate(meta.data.asOf) })}
                    </Badge>
                </div>
            )}
        </div>
    );
}

function DateField({
    label,
    value,
    onChange,
}: {
    label: string;
    value?: string;
    onChange: (v: string | undefined) => void;
}) {
    return (
        <label className="flex flex-col gap-1 text-xs font-medium text-muted">
            {label}
            <input
                type="date"
                value={value ?? ''}
                onChange={(e) => onChange(e.target.value || undefined)}
                className="h-9 rounded-md border border-line bg-surface px-2 text-sm font-normal text-fg"
            />
        </label>
    );
}
