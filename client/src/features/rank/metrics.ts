import type { RankMetric } from '@/shared/api/types';
import { formatDays, formatMoney, formatNumber, formatPercent } from '@/shared/format';

export const RANK_METRICS: readonly RankMetric[] = ['revenue', 'units', 'conversion', 'avgDays'];

/** A measure in the way people read it: rupees in crore and lakh, a share as a percent, days as days. */
export function formatMetric(metric: RankMetric, value: number | null): string {
    switch (metric) {
        case 'revenue':
            return formatMoney(value);
        case 'units':
            return formatNumber(value);
        case 'conversion':
            return formatPercent(value, 1);
        case 'avgDays':
            return formatDays(value);
    }
}
