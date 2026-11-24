import { ArrowDown, ArrowUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge, type Tone } from '@/design-system/components/Badge';
import type { Lead } from '@/shared/api/types';
import { formatDate, formatMoney } from '@/shared/format';
import { useSourceLabel } from '@/shared/labels';

export type SortKey = 'createdAt' | 'lastActivityAt' | 'dealValue' | 'customerName' | 'status';
export interface Sort {
    key: SortKey;
    dir: 'asc' | 'desc';
}

const STATUS_TONE: Record<Lead['status'], Tone> = {
    new: 'info',
    contacted: 'info',
    test_drive: 'accent',
    negotiation: 'accent',
    order_placed: 'warn',
    delivered: 'good',
    lost: 'bad',
};

interface LeadsTableProps {
    leads: Lead[];
    selected: Set<string>;
    allSelected: boolean;
    sort: Sort;
    onSort: (key: SortKey) => void;
    onToggle: (id: string) => void;
    onToggleAll: () => void;
}

export function LeadsTable({
    leads,
    selected,
    allSelected,
    sort,
    onSort,
    onToggle,
    onToggleAll,
}: LeadsTableProps) {
    const { t } = useTranslation();
    const sourceLabel = useSourceLabel();

    const header = (key: SortKey, label: string, extra = '') => {
        const active = sort.key === key;
        const Arrow = sort.dir === 'asc' ? ArrowUp : ArrowDown;
        return (
            <th
                scope="col"
                aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                className={`px-3 py-2 font-semibold ${extra}`}
            >
                <button
                    type="button"
                    onClick={() => onSort(key)}
                    className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-fg"
                >
                    {label}
                    {active && <Arrow size={12} aria-hidden />}
                </button>
            </th>
        );
    };

    return (
        <div className="overflow-x-auto">
            <table className="w-full text-left text-sm md:min-w-[820px]">
                <thead className="text-xs text-muted">
                    <tr>
                        <th scope="col" className="w-10 py-2 pl-4">
                            <input
                                type="checkbox"
                                aria-label={t('leads.selectAllLoaded')}
                                checked={allSelected}
                                onChange={onToggleAll}
                            />
                        </th>
                        {header('customerName', t('leads.col.customer'))}
                        <th
                            scope="col"
                            className="px-3 py-2 font-semibold uppercase tracking-wider"
                        >
                            {t('leads.col.branch')}
                        </th>
                        <th
                            scope="col"
                            className="hidden px-3 py-2 font-semibold uppercase tracking-wider md:table-cell"
                        >
                            {t('leads.col.model')}
                        </th>
                        {header('status', t('leads.col.status'))}
                        {header('createdAt', t('leads.col.created'), 'hidden md:table-cell')}
                        {header(
                            'lastActivityAt',
                            t('leads.col.lastActivity'),
                            'hidden md:table-cell',
                        )}
                        {header('dealValue', t('leads.col.value'), 'text-right')}
                    </tr>
                </thead>
                <tbody>
                    {leads.map((l) => (
                        <tr
                            key={l.id}
                            className={`border-t border-line ${selected.has(l.id) ? 'bg-accent-soft' : 'hover:bg-surface-2'}`}
                        >
                            <td className="py-2 pl-4">
                                <input
                                    type="checkbox"
                                    aria-label={t('leads.selectRow', { name: l.customerName })}
                                    checked={selected.has(l.id)}
                                    onChange={() => onToggle(l.id)}
                                />
                            </td>
                            <td className="px-3 py-2">
                                <div className="font-medium">{l.customerName}</div>
                                <div className="font-mono text-xs text-muted">
                                    {l.id} · {sourceLabel(l.source)}
                                </div>
                                <div className="text-xs text-muted md:hidden">{l.model}</div>
                            </td>
                            <td className="px-3 py-2">
                                <div>{l.branchName}</div>
                                <div className="text-xs text-muted">{l.repName}</div>
                            </td>
                            <td className="hidden px-3 py-2 md:table-cell">{l.model}</td>
                            <td className="px-3 py-2">
                                <Badge tone={STATUS_TONE[l.status]}>
                                    {t(`status.${l.status}`)}
                                </Badge>
                                {l.lostReason && (
                                    <div className="mt-0.5 text-xs text-muted">{l.lostReason}</div>
                                )}
                            </td>
                            <td className="hidden px-3 py-2 md:table-cell">
                                {formatDate(l.createdAt.slice(0, 10))}
                            </td>
                            <td className="hidden px-3 py-2 md:table-cell">
                                {formatDate(l.lastActivityAt.slice(0, 10))}
                            </td>
                            <td className="px-3 py-2 text-right font-medium">
                                {formatMoney(l.dealValue)}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
