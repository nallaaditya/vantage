import { useTranslation } from 'react-i18next';
import { Badge, type Tone } from '@/design-system/components/Badge';
import { Card } from '@/design-system/components/Card';
import type { Pattern } from '@/shared/api/types';
import { formatMoney } from '@/shared/format';
import { formatParams, useSourceLabel } from '@/shared/labels';

const CONFIDENCE_TONE: Record<Pattern['confidence'], Tone> = {
    high: 'good',
    medium: 'warn',
    low: 'neutral',
};

/** Something that keeps happening: the evidence, what is at stake and a ranked plan. */
export function PatternCard({ pattern }: { pattern: Pattern }) {
    const { t } = useTranslation();
    const sourceLabel = useSourceLabel();
    const params = formatParams({
        ...pattern.params,
        ...(typeof pattern.params.source === 'string'
            ? { source: sourceLabel(pattern.params.source) }
            : {}),
    });
    const key = `patterns.${pattern.type}`;

    return (
        <Card className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge tone={CONFIDENCE_TONE[pattern.confidence]}>
                    {t(`patterns.confidence.${pattern.confidence}`)}
                </Badge>
                <span className="text-sm text-muted">
                    {t('patterns.seen', { n: pattern.evidenceCount })}
                </span>
            </div>
            <h3 className="text-base font-semibold">{t(`${key}.title`, params)}</h3>
            <p className="text-sm text-muted">{t(`${key}.summary`, params)}</p>
            <dl className="grid grid-cols-2 gap-2 rounded-md bg-surface-2 p-2 text-sm">
                <div>
                    <dt className="text-xs text-muted">{t('actions.stake')}</dt>
                    <dd className="font-medium">{formatMoney(pattern.valueAtStake)}</dd>
                </div>
                <div>
                    <dt className="text-xs text-muted">{t('insightCard.recoverable')}</dt>
                    <dd className="font-medium">{formatMoney(pattern.recoverable)}</dd>
                </div>
            </dl>
            <div>
                <p className="text-sm font-medium">
                    {t('patterns.plan')}
                    {pattern.owner.name ? ` · ${pattern.owner.name}` : ''}
                </p>
                <ol className="mt-1 list-decimal pl-5 text-sm">
                    {pattern.steps.map((s) => (
                        <li key={s}>{t(`patterns.steps.${s}`)}</li>
                    ))}
                </ol>
            </div>
        </Card>
    );
}
