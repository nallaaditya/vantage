import { useTranslation } from 'react-i18next';
import { Card, CardHeader } from '@/design-system/components/Card';
import type { Overview } from '@/shared/api/types';
import { formatMoney, formatNumber } from '@/shared/format';

/** Where money is leaking, each leak priced in rupees. */
export function LeaksCard({ leaks }: { leaks: Overview['leaks'] }) {
    const { t } = useTranslation();
    const total = leaks.reduce((n, l) => n + l.value, 0);
    const max = Math.max(1, ...leaks.map((l) => l.value));
    return (
        <Card className="flex flex-col gap-3">
            <CardHeader title={t('overview.leaks.title')} subtitle={t('overview.leaks.sub')} />
            {[...leaks]
                .sort((a, b) => b.value - a.value)
                .map((l) => (
                    <div key={l.key} className="flex flex-col gap-1">
                        <div className="flex justify-between gap-2 text-sm">
                            <span>
                                {t(`overview.leaks.${l.key}`)}{' '}
                                <span className="text-muted">· {formatNumber(l.count)}</span>
                            </span>
                            <span className="font-semibold">{formatMoney(l.value)}</span>
                        </div>
                        <div className="h-2 rounded-full bg-surface-2">
                            <div
                                className="h-2 rounded-full bg-bad"
                                style={{ width: `${(l.value / max) * 100}%` }}
                            />
                        </div>
                    </div>
                ))}
            <p className="flex justify-between border-t border-line pt-2 text-sm font-semibold">
                <span>{t('overview.leaks.total')}</span>
                <span>{formatMoney(total)}</span>
            </p>
        </Card>
    );
}
