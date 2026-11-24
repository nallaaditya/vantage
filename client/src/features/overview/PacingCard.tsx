import { useTranslation } from 'react-i18next';
import { Card, CardHeader } from '@/design-system/components/Card';
import type { Overview } from '@/shared/api/types';
import { formatMoney, formatMonthYear, formatPercent } from '@/shared/format';
import { useRules } from '@/shared/settings/rules';

/** "Day 24 of 30: you should be at 80% of target and you are at 62%", with where the month will land. */
export function PacingCard({
    pacing,
    month,
}: {
    pacing: Overview['pacing'];
    /** A date inside the month being paced, shown so the card names its period */
    month: string;
}) {
    const { t } = useTranslation();
    const rules = useRules();
    if (!pacing) return null;
    const { actualShare, expectedShare, elapsedDays, totalDays } = pacing;
    const vsPace = actualShare === null ? null : actualShare / expectedShare;
    const tone =
        vsPace === null
            ? 'bg-accent'
            : vsPace >= rules.health.good
              ? 'bg-good'
              : vsPace >= rules.health.warn
                ? 'bg-warn'
                : 'bg-bad';
    const landing = formatMoney(pacing.projectedRevenue);

    return (
        <Card className="flex flex-col gap-3">
            <CardHeader
                title={t('overview.pace.title')}
                subtitle={`${formatMonthYear(month)} · ${t('overview.pace.day', { elapsed: elapsedDays, total: totalDays })}`}
            />
            {actualShare !== null && (
                <>
                    <div
                        className="relative h-3 rounded-full bg-surface-2"
                        role="img"
                        aria-label={t('overview.pace.aria', {
                            actual: Math.round(actualShare * 100),
                            expected: Math.round(expectedShare * 100),
                        })}
                    >
                        <div
                            className={`h-3 rounded-full ${tone}`}
                            style={{ width: `${Math.min(actualShare, 1) * 100}%` }}
                        />
                        <span
                            className="absolute -top-1 h-5 w-0.5 bg-fg"
                            style={{ left: `${Math.min(expectedShare, 1) * 100}%` }}
                            aria-hidden
                        />
                    </div>
                    <p className="text-sm">
                        {t('overview.pace.should', { expected: formatPercent(expectedShare) })}
                        {' · '}
                        <span className="font-semibold">
                            {t('overview.pace.actual', { actual: formatPercent(actualShare) })}
                        </span>
                    </p>
                </>
            )}
            <p className="text-sm text-muted">
                {pacing.projectedAttainment === null
                    ? t('overview.pace.landingNoTarget', { amount: landing })
                    : t('overview.pace.landing', {
                          amount: landing,
                          pct: formatPercent(pacing.projectedAttainment),
                      })}
            </p>
        </Card>
    );
}
