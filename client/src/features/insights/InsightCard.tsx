import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { Badge, type Tone } from '@/design-system/components/Badge';
import { Card } from '@/design-system/components/Card';
import type { Insight } from '@/shared/api/types';
import { formatMoney } from '@/shared/format';
import { formatParams } from '@/shared/labels';

const SEVERITY_TONE: Record<Insight['severity'], Tone> = {
    high: 'bad',
    medium: 'warn',
    low: 'info',
};

/**
 * One recommended action: what is wrong, how many rupees are at stake and the next step.
 * The sentences come from locale keys insights.<type>.title / summary / action.
 */
export function InsightCard({ insight, compact = false }: { insight: Insight; compact?: boolean }) {
    const { t } = useTranslation();
    const { search } = useLocation();
    const params = formatParams(insight.params);
    const key = `insights.${insight.type}`;

    return (
        <Card className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge tone={SEVERITY_TONE[insight.severity]}>
                    {t(`severity.${insight.severity}`)}
                </Badge>
                {insight.valueAtStake > 0 && (
                    <span className="text-sm font-semibold">
                        {formatMoney(insight.valueAtStake)}{' '}
                        <span className="font-normal text-muted">{t('insightCard.atStake')}</span>
                    </span>
                )}
            </div>
            <h3 className="text-base font-semibold">{t(`${key}.title`, params)}</h3>
            {!compact && <p className="text-sm text-muted">{t(`${key}.summary`, params)}</p>}
            {!compact && (
                <dl className="grid grid-cols-2 gap-2 rounded-md bg-surface-2 p-2 text-sm">
                    <div>
                        <dt className="text-xs text-muted">{t('insightCard.owner')}</dt>
                        <dd className="font-medium">
                            {insight.owner.name ?? t('insightCard.ownerTeam')}
                        </dd>
                    </div>
                    <div>
                        <dt className="text-xs text-muted">{t('insightCard.recoverable')}</dt>
                        <dd className="font-medium">{formatMoney(insight.recoverable)}</dd>
                    </div>
                </dl>
            )}
            <p className="text-sm">
                <span className="font-medium">{t('insightCard.nextStep')}: </span>
                {t(`${key}.action`, params)}
            </p>
            {!compact && (insight.repId || insight.branchId) && (
                <div className="mt-1 flex flex-wrap gap-3 text-sm">
                    {insight.repId && (
                        <Link
                            to={`/reps/${insight.repId}${search}`}
                            className="inline-flex items-center gap-1 font-medium text-accent"
                        >
                            {t('insightCard.viewRep')} <ArrowRight size={14} aria-hidden />
                        </Link>
                    )}
                    {insight.branchId && (
                        <Link
                            to={`/branches/${insight.branchId}${search}`}
                            className="inline-flex items-center gap-1 font-medium text-accent"
                        >
                            {t('insightCard.viewBranch')} <ArrowRight size={14} aria-hidden />
                        </Link>
                    )}
                </div>
            )}
        </Card>
    );
}
