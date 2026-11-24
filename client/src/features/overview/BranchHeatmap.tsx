import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Card, CardHeader } from '@/design-system/components/Card';
import { Skeleton } from '@/design-system/components/Skeleton';
import type { Overview } from '@/shared/api/types';
import { formatDays, formatPercent } from '@/shared/format';
import { useRules } from '@/shared/settings/rules';

type Branch = Overview['branches'][number];
type Flag = 'bad' | 'warn' | null;

const CELL: Record<'bad' | 'warn', string> = {
    bad: 'bg-bad-soft font-semibold text-bad',
    warn: 'bg-warn-soft font-semibold text-warn',
};

/** Branch by metric, where only the outliers are coloured; everything in line stays quiet. */
export function BranchHeatmap({ overview }: { overview: Overview | undefined }) {
    const { t } = useTranslation();
    const rules = useRules();
    const { search } = useLocation();
    const navigate = useNavigate();
    const group = overview?.kpis.conversion.value ?? null;
    const groupDays = overview?.kpis.avgDaysToDeliver.value ?? null;

    const conversionFlag = (b: Branch): Flag =>
        group && b.conversion !== null && b.leads >= rules.minLeadsBranch
            ? b.conversion < group * rules.laggingRatio
                ? 'bad'
                : null
            : null;
    // slower than the group by the same margin that makes a conversion rate lag
    const daysFlag = (b: Branch): Flag =>
        groupDays &&
        b.avgDaysToDeliver !== null &&
        b.avgDaysToDeliver > groupDays * (2 - rules.laggingRatio)
            ? 'warn'
            : null;
    const coldShare = (b: Branch) => (b.openCount ? b.staleCount / b.openCount : 0);
    const coldFlag = (b: Branch): Flag =>
        coldShare(b) > rules.staleShare.bad
            ? 'bad'
            : coldShare(b) > rules.staleShare.warn
              ? 'warn'
              : null;
    const revenueFlag = (b: Branch): Flag =>
        b.status === 'bad' ? 'bad' : b.status === 'warn' ? 'warn' : null;

    const cols: Array<{
        key: string;
        label: string;
        value: (b: Branch) => string;
        flag: (b: Branch) => Flag;
    }> = [
        {
            key: 'revenue',
            label: t('overview.heat.attainment'),
            value: (b) => formatPercent(b.attainment, 0),
            flag: revenueFlag,
        },
        {
            key: 'conversion',
            label: t('kpi.conversion'),
            value: (b) => formatPercent(b.conversion, 1),
            flag: conversionFlag,
        },
        {
            key: 'days',
            label: t('kpi.avgDays'),
            value: (b) => formatDays(b.avgDaysToDeliver),
            flag: daysFlag,
        },
        {
            key: 'cold',
            label: t('kpi.atRisk'),
            value: (b) => formatPercent(coldShare(b), 0),
            flag: coldFlag,
        },
    ];

    return (
        <Card>
            <CardHeader title={t('overview.heat.title')} subtitle={t('overview.heat.sub')} />
            {!overview ? (
                <Skeleton className="h-40 w-full" />
            ) : (
                <div className="-mx-4 overflow-x-auto px-4">
                    <table className="w-full min-w-[520px] text-left text-sm">
                        <thead className="text-xs text-muted">
                            <tr>
                                <th className="py-2 pr-3 font-medium">
                                    {t('overview.heat.branch')}
                                </th>
                                {cols.map((c) => (
                                    <th key={c.key} className="px-3 py-2 text-right font-medium">
                                        {c.label}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {overview.branches.map((b) => (
                                <tr
                                    key={b.id}
                                    className="cursor-pointer border-t border-line hover:bg-surface-2"
                                    onClick={() => navigate(`/branches/${b.id}${search}`)}
                                >
                                    <td className="py-2 pr-3 font-medium">
                                        <Link
                                            to={`/branches/${b.id}${search}`}
                                            className="text-accent"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            {b.name}
                                        </Link>
                                    </td>
                                    {cols.map((c) => {
                                        const f = c.flag(b);
                                        return (
                                            <td key={c.key} className="px-1 py-1 text-right">
                                                <span
                                                    className={`inline-block min-w-16 rounded px-2 py-1 ${
                                                        f ? CELL[f] : 'text-muted'
                                                    }`}
                                                >
                                                    {c.value(b)}
                                                </span>
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </Card>
    );
}
