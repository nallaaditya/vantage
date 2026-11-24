import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Badge } from '@/design-system/components/Badge';
import { Card } from '@/design-system/components/Card';
import { Skeleton } from '@/design-system/components/Skeleton';
import type { Reps } from '@/shared/api/types';
import { useRules, type Rules } from '@/shared/settings/rules';
import { formatDays, formatMoney, formatNumber, formatPercent } from '@/shared/format';

interface RepsTableProps {
    reps: Reps | undefined;
    showBranch?: boolean;
}

/** A rep is lagging when conversion is under the set share of the group's and there are enough leads to judge. */
function isLagging(
    conversion: number | null,
    group: number | null,
    leads: number,
    rules: Rules,
): boolean {
    return (
        conversion !== null &&
        group !== null &&
        leads >= rules.minLeadsRep &&
        conversion < group * rules.laggingRatio
    );
}

export function RepsTable({ reps, showBranch = true }: RepsTableProps) {
    const { t } = useTranslation();
    const rules = useRules();
    const { search } = useLocation();
    const navigate = useNavigate();

    return (
        <Card>
            {!reps ? (
                <Skeleton className="h-48 w-full" />
            ) : (
                <div className="-mx-4 overflow-x-auto px-4">
                    <table className="w-full min-w-[760px] text-left text-sm">
                        <thead className="text-xs uppercase tracking-wider text-muted">
                            <tr>
                                <th className="py-2 pr-3 font-semibold">{t('reps.table.rep')}</th>
                                {showBranch && (
                                    <th className="px-3 py-2 font-semibold">
                                        {t('reps.table.branch')}
                                    </th>
                                )}
                                <th className="px-3 py-2 text-right font-semibold">
                                    {t('reps.table.revenue')}
                                </th>
                                <th className="px-3 py-2 text-right font-semibold">
                                    {t('reps.table.cars')}
                                </th>
                                <th className="px-3 py-2 text-right font-semibold">
                                    {t('reps.table.leads')}
                                </th>
                                <th className="px-3 py-2 font-semibold">
                                    {t('reps.table.conversion')}
                                </th>
                                <th className="px-3 py-2 text-right font-semibold">
                                    {t('reps.table.days')}
                                </th>
                                <th className="py-2 pl-3 text-right font-semibold">
                                    {t('reps.table.stale')}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {reps.items.map((r) => (
                                <tr
                                    key={r.id}
                                    onClick={() => navigate(`/reps/${r.id}${search}`)}
                                    className="cursor-pointer border-t border-line hover:bg-surface-2"
                                >
                                    <td className="py-3 pr-3">
                                        <Link
                                            to={`/reps/${r.id}${search}`}
                                            className="font-medium text-accent"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            {r.name}
                                        </Link>
                                    </td>
                                    {showBranch && (
                                        <td className="px-3 py-3 text-muted">{r.branchName}</td>
                                    )}
                                    <td className="px-3 py-3 text-right font-medium">
                                        {formatMoney(r.revenue)}
                                    </td>
                                    <td className="px-3 py-3 text-right">
                                        {formatNumber(r.units)}
                                    </td>
                                    <td className="px-3 py-3 text-right">
                                        {formatNumber(r.leads)}
                                    </td>
                                    <td className="px-3 py-3">
                                        <div className="flex items-center gap-2">
                                            <span className="w-12 text-right">
                                                {formatPercent(r.conversion, 1)}
                                            </span>
                                            {isLagging(
                                                r.conversion,
                                                reps.groupConversion,
                                                r.leads,
                                                rules,
                                            ) && <Badge tone="bad">{t('reps.lagging')}</Badge>}
                                        </div>
                                    </td>
                                    <td className="px-3 py-3 text-right">
                                        {formatDays(r.avgDaysToDeliver)}
                                    </td>
                                    <td className="py-3 pl-3 text-right">
                                        {formatNumber(r.staleCount)}
                                        <div className="text-xs text-muted">
                                            {formatMoney(r.staleValue)}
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
