import { TrendingDown, TrendingUp } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Health } from '@/shared/api/types';
import { formatDelta } from '@/shared/format';
import { Skeleton } from './Skeleton';

interface KpiTileProps {
    label: string;
    value: string;
    /** Percent change versus the previous period */
    delta?: number | null;
    /** Whether a rise is good (revenue) or bad (days to deliver) */
    higherIsBetter?: boolean;
    status?: Health;
    hint?: ReactNode;
    deltaLabel?: string;
}

const STRIPE: Record<Health, string> = {
    good: 'bg-good',
    warn: 'bg-warn',
    bad: 'bg-bad',
    neutral: 'bg-line',
};

export function KpiTile({
    label,
    value,
    delta,
    higherIsBetter = true,
    status = 'neutral',
    hint,
    deltaLabel,
}: KpiTileProps) {
    const hasDelta = delta !== null && delta !== undefined;
    const up = hasDelta && delta > 0;
    const good = hasDelta && delta !== 0 && up === higherIsBetter;
    const tone = !hasDelta || delta === 0 ? 'text-muted' : good ? 'text-good' : 'text-bad';
    const Arrow = up ? TrendingUp : TrendingDown;

    return (
        <div className="relative min-w-0 overflow-hidden rounded-md border border-line bg-surface p-4">
            <span className={`absolute inset-y-0 left-0 w-1 ${STRIPE[status]}`} aria-hidden />
            <p className="truncate text-sm text-muted">{label}</p>
            <p className="mt-1 truncate text-xl font-semibold">{value}</p>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs">
                {hasDelta && (
                    <span className={`inline-flex items-center gap-1 font-medium ${tone}`}>
                        {delta !== 0 && <Arrow size={14} aria-hidden />}
                        {formatDelta(delta)}
                    </span>
                )}
                {hasDelta && deltaLabel && <span className="text-muted">{deltaLabel}</span>}
                {hint && <span className="text-muted">{hint}</span>}
            </div>
        </div>
    );
}

export function KpiTileSkeleton() {
    return (
        <div className="rounded-md border border-line bg-surface p-4">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-2 h-7 w-32" />
            <Skeleton className="mt-2 h-3 w-20" />
        </div>
    );
}
