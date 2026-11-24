import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardHeader } from '@/design-system/components/Card';
import { Skeleton } from '@/design-system/components/Skeleton';
import { useFunnel, useOverview } from '@/shared/api/hooks';
import { diffDays } from '@/shared/dates';
import { formatMoney, formatNumber, formatPercent } from '@/shared/format';
import { scenario } from './whatif';

function Slider({
    label,
    value,
    max,
    step,
    display,
    onChange,
}: {
    label: string;
    value: number;
    max: number;
    step: number;
    display: string;
    onChange: (v: number) => void;
}) {
    return (
        <label className="flex flex-col gap-1">
            <span className="flex justify-between text-sm">
                <span>{label}</span>
                <span className="font-semibold">{display}</span>
            </span>
            <input
                type="range"
                min={0}
                max={max}
                step={step}
                value={value}
                onChange={(e) => onChange(Number(e.target.value))}
                className="accent-[var(--accent)]"
            />
        </label>
    );
}

/** Two levers the dealership controls, and what each would be worth over 30 days. */
export function WhatIfPanel({ runRate }: { runRate: number }) {
    const { t } = useTranslation();
    const overview = useOverview({});
    const funnel = useFunnel({});
    const [winBack, setWinBack] = useState(0.25);
    const [lift, setLift] = useState(2);

    if (!overview.data || !funnel.data) {
        return (
            <Card>
                <Skeleton className="h-40 w-full" />
            </Card>
        );
    }
    const days = Math.max(1, diffDays(overview.data.range.from, overview.data.range.to) + 1);
    const per30 = 30 / days;
    const { leads, units, revenue, conversion } = overview.data.kpis;
    const result = scenario({
        fixableValue30d: funnel.data.lost.fixable.value * per30,
        winBack,
        leads30d: (leads.value ?? 0) * per30,
        liftPoints: lift,
        revenuePerCar: units.value ? (revenue.value ?? 0) / units.value : 0,
    });

    return (
        <Card>
            <CardHeader
                title={t('forecast.whatIf.title')}
                subtitle={t('forecast.whatIf.subtitle')}
            />
            <div className="grid gap-6 md:grid-cols-2">
                <div className="flex flex-col gap-5">
                    <Slider
                        label={t('forecast.whatIf.winBack')}
                        value={winBack}
                        max={0.5}
                        step={0.05}
                        display={formatPercent(winBack)}
                        onChange={setWinBack}
                    />
                    <Slider
                        label={t('forecast.whatIf.lift', {
                            now: formatPercent(conversion.value, 1),
                        })}
                        value={lift}
                        max={10}
                        step={0.5}
                        display={`+${formatNumber(lift, 1, true)} ${t('forecast.whatIf.points')}`}
                        onChange={setLift}
                    />
                </div>
                <div
                    className="flex flex-col justify-center gap-1 rounded-md bg-accent-soft p-4"
                    role="status"
                >
                    <p className="text-sm text-muted">{t('forecast.whatIf.result')}</p>
                    <p className="text-xl font-semibold text-accent">
                        +{formatMoney(result.total)}
                    </p>
                    <p className="text-sm text-muted">
                        {t('forecast.whatIf.split', {
                            winBack: formatMoney(result.fromWinBack),
                            conversion: formatMoney(result.fromConversion),
                        })}
                    </p>
                    {runRate > 0 && (
                        <p className="text-sm text-muted">
                            {t('forecast.whatIf.share', {
                                pct: formatPercent(result.total / runRate),
                            })}
                        </p>
                    )}
                </div>
            </div>
            <p className="mt-4 text-xs text-muted">{t('forecast.whatIf.assumptions')}</p>
        </Card>
    );
}
