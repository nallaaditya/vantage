import { ArrowRight, ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { Badge, type Tone } from '@/design-system/components/Badge';
import type { Insight } from '@/shared/api/types';
import { formatMoney } from '@/shared/format';
import { formatParams } from '@/shared/labels';

const SEVERITY_TONE: Record<Insight['severity'], Tone> = {
    high: 'bad',
    medium: 'warn',
    low: 'info',
};

/** One action as a single line that opens to the detail. A long list stays easy to scan. */
export function ActionRow({ insight }: { insight: Insight }) {
    const { t } = useTranslation();
    const { search } = useLocation();
    const [open, setOpen] = useState(false);
    const panel = useId();
    const params = formatParams(insight.params);
    const key = `insights.${insight.type}`;

    return (
        <li className="rounded-md border border-line bg-surface">
            <button
                type="button"
                aria-expanded={open}
                aria-controls={panel}
                onClick={() => setOpen(!open)}
                className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-left"
            >
                <Badge tone={SEVERITY_TONE[insight.severity]}>
                    {t(`severity.${insight.severity}`)}
                </Badge>
                <span className="min-w-0 flex-1 basis-60 font-medium">
                    {t(`${key}.title`, params)}
                </span>
                <span className="text-sm">
                    <span className="font-semibold">{formatMoney(insight.valueAtStake)}</span>{' '}
                    <span className="text-muted">{t('insightCard.atStake')}</span>
                </span>
                <span className="hidden w-36 truncate text-sm text-muted lg:block">
                    {insight.owner.name ?? t('insightCard.ownerTeam')}
                </span>
                <ChevronDown
                    size={16}
                    aria-hidden
                    className={`shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
                />
            </button>
            {open && (
                <div id={panel} className="flex flex-col gap-3 border-t border-line px-4 py-3">
                    <p className="text-sm text-muted">{t(`${key}.summary`, params)}</p>
                    <dl className="grid grid-cols-2 gap-2 rounded-md bg-surface-2 p-2 text-sm sm:max-w-md">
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
                    <p className="text-sm">
                        <span className="font-medium">{t('insightCard.nextStep')}: </span>
                        {t(`${key}.action`, params)}
                    </p>
                    {(insight.repId || insight.branchId) && (
                        <div className="flex flex-wrap gap-3 text-sm">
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
                                    {t('insightCard.viewBranch')}{' '}
                                    <ArrowRight size={14} aria-hidden />
                                </Link>
                            )}
                        </div>
                    )}
                </div>
            )}
        </li>
    );
}
