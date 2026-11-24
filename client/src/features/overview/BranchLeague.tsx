import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useRules } from '@/shared/settings/rules';
import { HealthBadge } from '@/design-system/components/Badge';
import { Card, CardHeader } from '@/design-system/components/Card';
import { Skeleton } from '@/design-system/components/Skeleton';
import type { BranchRow } from '@/shared/api/types';
import { formatDays, formatMoney, formatNumber, formatPercent } from '@/shared/format';

interface BranchLeagueProps {
    branches: BranchRow[] | undefined;
    groupConversion: number | null;
}

/** Conversion bar colour: lagging is red, below the group is amber, otherwise green. */
function conversionTone(
    conversion: number | null,
    group: number | null,
    laggingRatio: number,
): string {
    if (conversion === null || group === null) return 'bg-line';
    if (conversion < group * laggingRatio) return 'bg-bad';
    if (conversion < group) return 'bg-warn';
    return 'bg-good';
}

export function BranchLeague({ branches, groupConversion }: BranchLeagueProps) {
    const { t } = useTranslation();
    const rules = useRules();
    const { search } = useLocation();
    const navigate = useNavigate();

    return (
        <Card>
            <CardHeader title={t('overview.league')} subtitle={t('overview.leagueSub')} />
            {!branches ? (
                <Skeleton className="h-48 w-full" />
            ) : (
                <div className="-mx-4 overflow-x-auto px-4">
                    <table className="w-full min-w-[720px] text-left text-sm">
                        <thead className="text-xs uppercase tracking-wider text-muted">
                            <tr>
                                <th className="py-2 pr-3 font-semibold">
                                    {t('overview.table.branch')}
                                </th>
                                <th className="px-3 py-2 text-right font-semibold">
                                    {t('overview.table.revenue')}
                                </th>
                                <th className="px-3 py-2 font-semibold">
                                    {t('overview.table.vsTarget')}
                                </th>
                                <th className="px-3 py-2 text-right font-semibold">
                                    {t('overview.table.cars')}
                                </th>
                                <th className="px-3 py-2 font-semibold">
                                    {t('overview.table.conversion')}
                                </th>
                                <th className="px-3 py-2 text-right font-semibold">
                                    {t('overview.table.days')}
                                </th>
                                <th className="py-2 pl-3 text-right font-semibold">
                                    {t('overview.table.stale')}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {branches.map((b) => (
                                <tr
                                    key={b.id}
                                    onClick={() => navigate(`/branches/${b.id}${search}`)}
                                    className="cursor-pointer border-t border-line hover:bg-surface-2"
                                >
                                    <td className="py-3 pr-3">
                                        <Link
                                            to={`/branches/${b.id}${search}`}
                                            className="font-medium text-accent"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            {b.name}
                                        </Link>
                                        <div className="text-xs text-muted">{b.city}</div>
                                    </td>
                                    <td className="px-3 py-3 text-right font-medium">
                                        {formatMoney(b.revenue)}
                                    </td>
                                    <td className="px-3 py-3">
                                        <div className="flex items-center gap-2">
                                            <span className="w-12 text-right">
                                                {formatPercent(b.attainment)}
                                            </span>
                                            <HealthBadge status={b.status} />
                                        </div>
                                    </td>
                                    <td className="px-3 py-3 text-right">
                                        {formatNumber(b.units)}
                                    </td>
                                    <td className="px-3 py-3">
                                        <div className="flex items-center gap-2">
                                            <span className="w-12 text-right">
                                                {formatPercent(b.conversion, 1)}
                                            </span>
                                            <div className="h-2 w-20 overflow-hidden rounded-full bg-surface-2">
                                                <div
                                                    className={`h-full ${conversionTone(b.conversion, groupConversion, rules.laggingRatio)}`}
                                                    style={{
                                                        width: `${Math.min((b.conversion ?? 0) * 100, 100)}%`,
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-3 py-3 text-right">
                                        {formatDays(b.avgDaysToDeliver)}
                                    </td>
                                    <td className="py-3 pl-3 text-right">
                                        {formatNumber(b.staleCount)}
                                        <div className="text-xs text-muted">
                                            {formatMoney(b.staleValue)}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </Card>
    );
}
