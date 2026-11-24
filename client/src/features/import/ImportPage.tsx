import { Check } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '@/design-system/components/Card';
import { Badge } from '@/design-system/components/Badge';
import { ErrorState } from '@/design-system/components/ErrorState';
import { Segmented } from '@/design-system/components/Segmented';
import { Skeleton } from '@/design-system/components/Skeleton';
import {
    useBatches,
    useConnectors,
    useImportFields,
    usePreview,
    useStartImport,
} from '@/shared/api/hooks';
import type { Inspect, Mapping, Preview } from '@/shared/api/types';
import { formatDateTime, formatNumber } from '@/shared/format';
import { MappingStep } from './MappingStep';
import { ReviewStep } from './ReviewStep';
import { RunStep } from './RunStep';
import { UploadStep } from './UploadStep';

const STEPS = ['upload', 'map', 'review', 'run'] as const;
type Step = (typeof STEPS)[number];

interface Wizard {
    step: Step;
    uploadId?: string;
    inspect?: Inspect;
    sheet?: string;
    mapping: Mapping;
    preview?: Preview;
    jobId?: string;
}

function Stepper({ current }: { current: Step }) {
    const { t } = useTranslation();
    const at = STEPS.indexOf(current);
    return (
        <ol className="flex flex-wrap gap-x-6 gap-y-2" aria-label={t('import.steps.label')}>
            {STEPS.map((s, i) => (
                <li
                    key={s}
                    aria-current={i === at ? 'step' : undefined}
                    className={`flex items-center gap-2 text-sm ${i === at ? 'font-semibold text-fg' : 'text-muted'}`}
                >
                    <span
                        className={`grid h-6 w-6 place-items-center rounded-full text-xs ${
                            i < at
                                ? 'bg-good-soft text-good'
                                : i === at
                                  ? 'bg-accent text-on-accent'
                                  : 'bg-surface-2'
                        }`}
                    >
                        {i < at ? <Check size={14} aria-hidden /> : i + 1}
                    </span>
                    {t(`import.steps.${s}`)}
                </li>
            ))}
        </ol>
    );
}

function UploadTab() {
    const fields = useImportFields();
    const preview = usePreview();
    const start = useStartImport();
    const [w, setW] = useState<Wizard>({ step: 'upload', mapping: {} });

    if (fields.isError) return <ErrorState error={fields.error} onRetry={() => fields.refetch()} />;
    const sheet = w.inspect?.sheets.find((s) => s.name === w.sheet);
    const request = () => ({ uploadId: w.uploadId!, sheet: w.sheet!, mapping: w.mapping });

    return (
        <div className="flex flex-col gap-4">
            <Stepper current={w.step} />
            {w.step === 'upload' && (
                <UploadStep
                    onReady={(upload, inspect) =>
                        setW({
                            step: 'map',
                            uploadId: upload.id,
                            inspect,
                            sheet: inspect.sheets[0].name,
                            mapping: inspect.sheets[0].suggested,
                        })
                    }
                />
            )}
            {w.step === 'map' && w.inspect && sheet && fields.data && (
                <MappingStep
                    inspect={w.inspect}
                    sheet={sheet}
                    fields={fields.data.fields}
                    mapping={w.mapping}
                    loading={preview.isPending}
                    onSheet={(name) =>
                        setW({
                            ...w,
                            sheet: name,
                            mapping: w.inspect!.sheets.find((s) => s.name === name)!.suggested,
                        })
                    }
                    onMapping={(mapping) => setW({ ...w, mapping })}
                    onBack={() => setW({ step: 'upload', mapping: {} })}
                    onNext={() =>
                        preview.mutate(request(), {
                            onSuccess: (p) => setW({ ...w, step: 'review', preview: p }),
                        })
                    }
                />
            )}
            {w.step === 'map' && !fields.data && <Skeleton className="h-64 w-full" />}
            {w.step === 'review' && w.preview && sheet && (
                <ReviewStep
                    preview={w.preview}
                    headers={sheet.headers}
                    starting={start.isPending}
                    onBack={() => setW({ ...w, step: 'map' })}
                    onStart={() =>
                        start.mutate(request(), {
                            onSuccess: (r) => setW({ ...w, step: 'run', jobId: r.jobId }),
                        })
                    }
                />
            )}
            {w.step === 'run' && w.jobId && (
                <RunStep jobId={w.jobId} onAnother={() => setW({ step: 'upload', mapping: {} })} />
            )}
        </div>
    );
}

function ConnectorsTab() {
    const { t } = useTranslation();
    const connectors = useConnectors();
    if (connectors.isError)
        return <ErrorState error={connectors.error} onRetry={() => connectors.refetch()} />;
    if (!connectors.data) return <Skeleton className="h-40 w-full" />;
    return (
        <div className="flex flex-col gap-3">
            <p className="text-muted">{t('import.connectors.hint')}</p>
            <ul className="grid gap-3 md:grid-cols-2">
                {connectors.data.items.map((c) => (
                    <li key={c.id}>
                        <Card className="flex items-center justify-between gap-3">
                            <span className="font-medium">{t(c.labelKey)}</span>
                            <Badge tone={c.available ? 'good' : 'neutral'}>
                                {t(
                                    c.available
                                        ? 'import.connectors.ready'
                                        : 'import.connectors.soon',
                                )}
                            </Badge>
                        </Card>
                    </li>
                ))}
            </ul>
        </div>
    );
}

function HistoryTab() {
    const { t } = useTranslation();
    const batches = useBatches();
    if (batches.isError)
        return <ErrorState error={batches.error} onRetry={() => batches.refetch()} />;
    if (!batches.data) return <Skeleton className="h-40 w-full" />;
    if (!batches.data.items.length)
        return <p className="text-muted">{t('import.history.empty')}</p>;
    return (
        <Card>
            <div className="-mx-4 overflow-x-auto px-4">
                <table className="w-full min-w-[560px] text-left text-sm">
                    <thead className="text-xs uppercase tracking-wider text-muted">
                        <tr>
                            <th className="py-2 pr-3">{t('import.history.when')}</th>
                            <th className="px-3 py-2">{t('import.history.source')}</th>
                            <th className="px-3 py-2">{t('import.history.file')}</th>
                            <th className="px-3 py-2 text-right">{t('import.history.saved')}</th>
                            <th className="py-2 pl-3 text-right">{t('import.history.rejected')}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {batches.data.items.map((b) => (
                            <tr key={b.id} className="border-t border-line">
                                <td className="py-2 pr-3">{formatDateTime(b.createdAt)}</td>
                                <td className="px-3 py-2">{b.source}</td>
                                <td className="px-3 py-2">{b.filename ?? '—'}</td>
                                <td className="px-3 py-2 text-right">{formatNumber(b.rowsOk)}</td>
                                <td className="py-2 pl-3 text-right">
                                    {formatNumber(b.rowsRejected)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </Card>
    );
}

const TABS = ['connectors', 'upload', 'history'] as const;

export function ImportPage() {
    const { t } = useTranslation();
    const [tab, setTab] = useState<(typeof TABS)[number]>('connectors');
    return (
        <div className="flex flex-col gap-4">
            <div>
                <h1 className="text-xl font-semibold">{t('import.title')}</h1>
                <p className="text-muted">{t('import.subtitle')}</p>
            </div>
            <Segmented
                label={t('import.tabsLabel')}
                value={tab}
                onChange={(v) => setTab(v as (typeof TABS)[number])}
                options={TABS.map((v) => ({ value: v, label: t(`import.tabs.${v}`) }))}
            />
            {tab === 'upload' && <UploadTab />}
            {tab === 'connectors' && <ConnectorsTab />}
            {tab === 'history' && <HistoryTab />}
        </div>
    );
}
