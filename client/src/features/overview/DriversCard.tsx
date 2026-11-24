import { useTranslation } from 'react-i18next';
import { Card, CardHeader } from '@/design-system/components/Card';
import type { Overview } from '@/shared/api/types';
import { formatMoney } from '@/shared/format';

const signed = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${formatMoney(Math.abs(v))}`;

/** Why revenue moved: the change split into lead volume, conversion and deal size. */
export function DriversCard({ drivers }: { drivers: Overview['drivers'] }) {
    const { t } = useTranslation();
    const rows = drivers
        ? ([
              ['volume', drivers.volume],
              ['conversion', drivers.conversion],
              ['dealValue', drivers.dealValue],
          ] as const)
        : [];
    const max = Math.max(1, ...rows.map(([, v]) => Math.abs(v)));

    return (
        <Card className="flex flex-col gap-3">
            <CardHeader title={t('overview.drivers.title')} subtitle={t('overview.drivers.sub')} />
            {!drivers ? (
                <p className="text-sm text-muted">{t('overview.drivers.empty')}</p>
            ) : (
                <>
                    {rows.map(([key, value]) => (
                        <div key={key} className="flex flex-col gap-1">
                            <div className="flex justify-between text-sm">
                                <span>{t(`overview.drivers.${key}`)}</span>
                                <span
                                    className={`font-semibold ${value >= 0 ? 'text-good' : 'text-bad'}`}
                                >
                                    {signed(value)}
                                </span>
                            </div>
                            <div className="h-2 rounded-full bg-surface-2">
                                <div
                                    className={`h-2 rounded-full ${value >= 0 ? 'bg-good' : 'bg-bad'}`}
                                    style={{ width: `${(Math.abs(value) / max) * 100}%` }}
                                />
                            </div>
                        </div>
                    ))}
                    <p className="flex justify-between border-t border-line pt-2 text-sm font-semibold">
                        <span>{t('overview.drivers.total')}</span>
                        <span>{signed(drivers.total)}</span>
                    </p>
                </>
            )}
        </Card>
    );
}
