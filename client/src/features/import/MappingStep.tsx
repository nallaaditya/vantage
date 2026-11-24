import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/design-system/components/Button';
import { Card } from '@/design-system/components/Card';
import { Select } from '@/design-system/components/Select';
import { Badge } from '@/design-system/components/Badge';
import type { ImportField, Inspect, Mapping } from '@/shared/api/types';
import { missingRequired, setColumns, setSeparator, usedColumns } from './mapping';

type Sheet = Inspect['sheets'][number];

interface MappingStepProps {
    inspect: Inspect;
    sheet: Sheet;
    fields: ImportField[];
    mapping: Mapping;
    loading: boolean;
    onSheet: (name: string) => void;
    onMapping: (m: Mapping) => void;
    onBack: () => void;
    onNext: () => void;
}

/** What the first data row holds for the chosen columns, so the user can see they picked the right one. */
const example = (sheet: Sheet, columns: string[], separator: string) =>
    columns
        .map((c) => sheet.sample[0]?.[sheet.headers.indexOf(c)] ?? '')
        .filter(Boolean)
        .join(separator);

function FieldRow({
    field,
    sheet,
    mapping,
    onMapping,
}: {
    field: ImportField;
    sheet: Sheet;
    mapping: Mapping;
    onMapping: (m: Mapping) => void;
}) {
    const { t } = useTranslation();
    const current = mapping[field.key];
    const columns = current?.columns ?? [];
    const taken = usedColumns(mapping);
    const free = sheet.headers.filter((h) => !taken.has(h));
    const label = t(`import.field.${field.key}`);

    return (
        <li className="grid gap-2 border-t border-line py-3 first:border-t-0 md:grid-cols-[14rem_1fr_12rem] md:items-start">
            <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{label}</span>
                {field.required && <Badge tone="accent">{t('import.map.required')}</Badge>}
            </div>

            <div className="flex min-w-0 flex-col gap-2">
                {field.concat ? (
                    <>
                        <div className="flex flex-wrap gap-2">
                            {columns.map((c) => (
                                <span
                                    key={c}
                                    className="inline-flex items-center gap-1 rounded-full bg-accent-soft py-0.5 pl-2.5 pr-1 text-sm text-accent"
                                >
                                    {c}
                                    <button
                                        type="button"
                                        aria-label={t('import.map.remove', { column: c })}
                                        onClick={() =>
                                            onMapping(
                                                setColumns(
                                                    mapping,
                                                    field.key,
                                                    columns.filter((x) => x !== c),
                                                ),
                                            )
                                        }
                                        className="grid h-5 w-5 place-items-center rounded-full hover:bg-surface"
                                    >
                                        <X size={12} aria-hidden />
                                    </button>
                                </span>
                            ))}
                        </div>
                        <Select
                            label={columns.length ? t('import.map.addColumn') : label}
                            aria-label={`${label}: ${t('import.map.addColumn')}`}
                            value=""
                            allLabel={t('import.map.choose')}
                            options={free.map((h) => ({ value: h, label: h }))}
                            onChange={(v) =>
                                v && onMapping(setColumns(mapping, field.key, [...columns, v]))
                            }
                        />
                        {columns.length > 1 && (
                            <label className="flex items-center gap-2 text-sm text-muted">
                                {t('import.map.separator')}
                                <input
                                    value={current?.separator ?? ' '}
                                    maxLength={10}
                                    onChange={(e) =>
                                        onMapping(setSeparator(mapping, field.key, e.target.value))
                                    }
                                    className="h-8 w-20 rounded-md border border-line bg-surface px-2 font-mono text-fg"
                                />
                            </label>
                        )}
                    </>
                ) : (
                    <Select
                        label={t('import.map.column')}
                        aria-label={label}
                        value={columns[0] ?? ''}
                        allLabel={t('import.map.none')}
                        options={[...(columns[0] ? [columns[0]] : []), ...free].map((h) => ({
                            value: h,
                            label: h,
                        }))}
                        onChange={(v) => onMapping(setColumns(mapping, field.key, v ? [v] : []))}
                    />
                )}
            </div>

            <p
                className="truncate text-sm text-muted"
                title={example(sheet, columns, current?.separator ?? ' ')}
            >
                {columns.length ? (
                    <>
                        <span className="text-xs uppercase tracking-wider">
                            {t('import.map.example')}
                        </span>{' '}
                        {example(sheet, columns, current?.separator ?? ' ') || '—'}
                    </>
                ) : (
                    field.type !== 'text' && t(`import.hint.${field.type}`)
                )}
            </p>
        </li>
    );
}

export function MappingStep(p: MappingStepProps) {
    const { t } = useTranslation();
    const missing = missingRequired(
        p.mapping,
        p.fields.filter((f) => f.required).map((f) => f.key),
    );

    return (
        <div className="flex flex-col gap-4">
            {p.inspect.sheets.length > 1 && (
                <Select
                    label={t('import.map.sheet')}
                    value={p.sheet.name}
                    options={p.inspect.sheets.map((s) => ({ value: s.name, label: s.name }))}
                    onChange={p.onSheet}
                />
            )}
            <Card>
                <h2 className="text-md font-semibold">{t('import.map.title')}</h2>
                <p className="mb-2 text-sm text-muted">{t('import.map.hint')}</p>
                <ul>
                    {p.fields.map((f) => (
                        <FieldRow
                            key={f.key}
                            field={f}
                            sheet={p.sheet}
                            mapping={p.mapping}
                            onMapping={p.onMapping}
                        />
                    ))}
                </ul>
            </Card>
            {missing.length > 0 && (
                <p role="status" className="text-sm text-warn">
                    {t('import.map.missing', {
                        fields: missing.map((k) => t(`import.field.${k}`)).join(', '),
                    })}
                </p>
            )}
            <div className="flex justify-between">
                <Button onClick={p.onBack}>{t('import.back')}</Button>
                <Button
                    variant="primary"
                    disabled={missing.length > 0}
                    loading={p.loading}
                    onClick={p.onNext}
                >
                    {t('import.map.next')}
                </Button>
            </div>
        </div>
    );
}
