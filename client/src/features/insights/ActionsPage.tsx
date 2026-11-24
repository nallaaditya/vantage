import { CheckCircle2, Clock, IndianRupee } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/design-system/components/Button';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { Segmented } from '@/design-system/components/Segmented';
import { Skeleton } from '@/design-system/components/Skeleton';
import { KpiTile } from '@/design-system/components/KpiTile';
import { FilterBar } from '@/features/filters/FilterBar';
import { useInsights, usePatterns } from '@/shared/api/hooks';
import { formatMoney, formatNumber } from '@/shared/format';
import { useDashboardQuery } from '@/shared/filters/useDashboardQuery';
import { ActionRow } from './ActionRow';
import { PatternCard } from './PatternCard';

const PAGE = 10;
const PATTERN_PAGE = 4;

/** Everything that needs attention, most urgent first, each with the rupees at stake and a next step. */
export function ActionsPage() {
    const { t } = useTranslation();
    const query = useDashboardQuery();
    const insights = useInsights(query.params, 30, query.ready);
    // patterns come from the whole history, whatever period the actions above are for
    const patterns = usePatterns({ ...query.params, from: undefined, to: undefined }, query.ready);
    const [order, setOrder] = useState<'urgency' | 'recoverable'>('urgency');
    const [severity, setSeverity] = useState<'all' | 'high' | 'medium' | 'low'>('all');
    const [shown, setShown] = useState(PAGE);
    const [patternsShown, setPatternsShown] = useState(PATTERN_PAGE);
    const items = insights.data?.items;
    const all = useMemo(() => {
        const list = items ?? [];
        return order === 'recoverable'
            ? [...list].sort((a, b) => b.recoverable - a.recoverable)
            : list;
    }, [items, order]);
    const counts = useMemo(
        () => ({
            high: all.filter((i) => i.severity === 'high').length,
            medium: all.filter((i) => i.severity === 'medium').length,
            low: all.filter((i) => i.severity === 'low').length,
        }),
        [all],
    );
    const visible = severity === 'all' ? all : all.filter((i) => i.severity === severity);
    return (
        <div className="flex flex-col gap-4">
            <div>
                <h1 className="text-xl font-semibold">{t('actions.title')}</h1>
                <p className="text-muted">{t('actions.subtitle')}</p>
            </div>
            <FilterBar query={query} />

            {insights.isError ? (
                <ErrorState error={insights.error} onRetry={() => insights.refetch()} />
            ) : !items ? (
                <div className="grid gap-3 lg:grid-cols-2">
                    {Array.from({ length: 4 }, (_, i) => (
                        <Skeleton key={i} className="h-36 w-full" />
                    ))}
                </div>
            ) : items.length === 0 ? (
                <EmptyState icon={CheckCircle2} title={t('actions.empty')} />
            ) : (
                <>
                    {insights.data && (
                        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                            <KpiTile
                                label={t('actions.stake')}
                                value={formatMoney(insights.data.summary.valueAtStake)}
                            />
                            <KpiTile
                                label={t('actions.recoverable')}
                                value={formatMoney(insights.data.summary.recoverable)}
                                status="good"
                                hint={t('actions.recoverableHint')}
                            />
                            <KpiTile
                                label={t('severity.high')}
                                value={formatNumber(insights.data.summary.bySeverity.high)}
                                status="bad"
                            />
                            <KpiTile
                                label={t('severity.medium')}
                                value={formatNumber(insights.data.summary.bySeverity.medium)}
                                status="warn"
                            />
                        </div>
                    )}

                    <div className="flex flex-wrap items-end justify-between gap-3">
                        <div
                            role="group"
                            aria-label={t('actions.filterBySeverity')}
                            className="flex flex-wrap gap-2"
                        >
                            {(['all', 'high', 'medium', 'low'] as const).map((s) => {
                                const n = s === 'all' ? all.length : counts[s];
                                if (s !== 'all' && n === 0) return null;
                                const active = severity === s;
                                return (
                                    <button
                                        key={s}
                                        type="button"
                                        aria-pressed={active}
                                        onClick={() => {
                                            setSeverity(s);
                                            setShown(PAGE);
                                        }}
                                        className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors ${
                                            active
                                                ? 'border-accent bg-accent-soft font-medium text-accent'
                                                : 'border-line bg-surface text-muted hover:text-fg'
                                        }`}
                                    >
                                        {s === 'all' ? t('actions.all') : t(`severity.${s}`)}
                                        <span className="text-xs">{n}</span>
                                    </button>
                                );
                            })}
                        </div>
                        <Segmented
                            label={t('actions.rankBy')}
                            value={order}
                            options={[
                                {
                                    value: 'urgency',
                                    label: t('actions.rank.urgency'),
                                    icon: Clock,
                                },
                                {
                                    value: 'recoverable',
                                    label: t('actions.rank.recoverable'),
                                    icon: IndianRupee,
                                },
                            ]}
                            onChange={(v) => {
                                setOrder(v as 'urgency' | 'recoverable');
                                setShown(PAGE);
                            }}
                        />
                    </div>
                    <p className="text-xs text-muted">{t(`actions.rankNote.${order}`)}</p>

                    <p className="text-sm font-medium" role="status">
                        {t('actions.summary', { count: visible.length })}
                    </p>
                    <ul className="flex flex-col gap-2">
                        {visible.slice(0, shown).map((i) => (
                            <ActionRow key={i.id} insight={i} />
                        ))}
                    </ul>
                    {visible.length > shown && (
                        <Button onClick={() => setShown(shown + PAGE)}>
                            {t('actions.showMore', {
                                count: Math.min(PAGE, visible.length - shown),
                                left: visible.length - shown,
                            })}
                        </Button>
                    )}
                </>
            )}
            {patterns.data && (
                <section className="flex flex-col gap-3">
                    <div>
                        <h2 className="text-lg font-semibold">{t('patterns.title')}</h2>
                        <p className="text-sm text-muted">{t('patterns.sub')}</p>
                    </div>
                    {patterns.data.items.length === 0 ? (
                        <p className="text-sm text-muted">{t('patterns.none')}</p>
                    ) : (
                        <div className="grid gap-3 lg:grid-cols-2">
                            {patterns.data.items.slice(0, patternsShown).map((p) => (
                                <PatternCard key={p.id} pattern={p} />
                            ))}
                        </div>
                    )}
                    {patterns.data.items.length > patternsShown && (
                        <Button onClick={() => setPatternsShown(patternsShown + PATTERN_PAGE)}>
                            {t('patterns.showMore', {
                                left: patterns.data.items.length - patternsShown,
                            })}
                        </Button>
                    )}
                    {!patterns.data.notes.seasonalityReliable && (
                        <p className="text-xs text-muted">
                            {t('patterns.seasonal', { months: patterns.data.notes.months })}
                        </p>
                    )}
                </section>
            )}
        </div>
    );
}
