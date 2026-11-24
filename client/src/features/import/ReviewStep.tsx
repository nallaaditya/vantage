import { useTranslation } from 'react-i18next';
import { Badge } from '@/design-system/components/Badge';
import { Button } from '@/design-system/components/Button';
import { Card } from '@/design-system/components/Card';
import type { Preview } from '@/shared/api/types';
import { formatDate, formatMoney, formatNumber } from '@/shared/format';

interface ReviewStepProps {
    preview: Preview;
    headers: string[];
    starting: boolean;
    onBack: () => void;
    onStart: () => void;
}

/** A dry run over the first rows: what will be saved, and which rows would be rejected and why. */
export function ReviewStep({ preview, headers, starting, onBack, onStart }: ReviewStepProps) {
    const { t } = useTranslation();
    const rejected = preview.rows.filter((r) => r.errors.length);
    const good = preview.rows.filter((r) => !r.errors.length);

    return (
        <div className="flex flex-col gap-4">
            <Card className="flex flex-wrap items-center gap-3">
                <h2 className="text-md font-semibold">
                    {t('import.review.summary', {
                        ok: formatNumber(preview.ok),
                        scanned: formatNumber(preview.scanned),
                    })}
                </h2>
                {preview.rejected > 0 && (
                    <Badge tone="bad">
                        {t('import.review.rejected', { count: preview.rejected })}
                    </Badge>
                )}
                <p className="w-full text-sm text-muted">{t('import.review.note')}</p>
            </Card>

            {rejected.length > 0 && (
                <Card>
                    <h3 className="mb-2 font-semibold text-bad">{t('import.review.problems')}</h3>
                    <div className="-mx-4 overflow-x-auto px-4">
                        <table className="w-full min-w-[640px] text-left text-sm">
                            <thead className="text-xs uppercase tracking-wider text-muted">
                                <tr>
                                    <th className="py-2 pr-3">{t('import.review.row')}</th>
                                    <th className="px-3 py-2">{t('import.review.reason')}</th>
                                    {headers.slice(0, 4).map((h) => (
                                        <th key={h} className="px-3 py-2">
                                            {h}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {rejected.map((r) => (
                                    <tr key={r.row} className="border-t border-line align-top">
                                        <td className="py-2 pr-3">{r.row}</td>
                                        <td className="px-3 py-2 text-bad">
                                            {r.errors.join('; ')}
                                        </td>
                                        {r.source.slice(0, 4).map((c, i) => (
                                            <td key={i} className="px-3 py-2">
                                                {c}
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}

            {good.length > 0 && (
                <Card>
                    <h3 className="mb-2 font-semibold">{t('import.review.willSave')}</h3>
                    <div className="-mx-4 overflow-x-auto px-4">
                        <table className="w-full min-w-[640px] text-left text-sm">
                            <thead className="text-xs uppercase tracking-wider text-muted">
                                <tr>
                                    <th className="py-2 pr-3">{t('import.field.id')}</th>
                                    <th className="px-3 py-2">{t('import.field.customerName')}</th>
                                    <th className="px-3 py-2">{t('import.field.status')}</th>
                                    <th className="px-3 py-2">{t('import.field.branchId')}</th>
                                    <th className="px-3 py-2">{t('import.field.createdAt')}</th>
                                    <th className="py-2 pl-3 text-right">
                                        {t('import.field.dealValue')}
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {good.slice(0, 10).map((r) => (
                                    <tr key={r.row} className="border-t border-line">
                                        <td className="py-2 pr-3 font-mono">{r.lead?.id}</td>
                                        <td className="px-3 py-2">{r.lead?.customerName}</td>
                                        <td className="px-3 py-2">
                                            {t(`status.${r.lead?.status}`)}
                                        </td>
                                        <td className="px-3 py-2">{r.lead?.branchId}</td>
                                        <td className="px-3 py-2">
                                            {formatDate(r.lead?.createdAt.slice(0, 10))}
                                        </td>
                                        <td className="py-2 pl-3 text-right">
                                            {formatMoney(r.lead?.dealValue)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}

            <div className="flex justify-between">
                <Button onClick={onBack}>{t('import.back')}</Button>
                <Button
                    variant="primary"
                    disabled={preview.ok === 0}
                    loading={starting}
                    onClick={onStart}
                >
                    {t('import.review.start')}
                </Button>
            </div>
        </div>
    );
}
