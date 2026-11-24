import {
    HEALTH_THRESHOLDS,
    LAGGING_CONVERSION_RATIO,
    MIN_LEADS_FOR_COMPARISON,
} from '../../shared/constants/metrics.constants';

export type Health = 'good' | 'warn' | 'bad' | 'neutral';

/** a / b, or null when b is zero or either is missing. */
export function ratio(a: number | null, b: number | null): number | null {
    if (a === null || b === null || b === 0) return null;
    return a / b;
}

/** Percent change from previous to current, one decimal; null when there is no baseline. */
export function deltaPct(current: number | null, previous: number | null): number | null {
    if (current === null || previous === null || previous === 0) return null;
    return Math.round(((current - previous) / previous) * 1000) / 10;
}

export function healthFor(attainment: number | null): Health {
    if (attainment === null) return 'neutral';
    if (attainment >= HEALTH_THRESHOLDS.good) return 'good';
    if (attainment >= HEALTH_THRESHOLDS.warn) return 'warn';
    return 'bad';
}

export interface HeadlineInput {
    groupConversion: number | null;
    revenueAttainment: number | null;
    staleCount: number;
    branches: Array<{ name: string; leads: number; units: number; conversion: number | null }>;
}

export interface Headline {
    key: string;
    params: Record<string, string | number>;
}

const pct = (v: number) => Math.round(v * 1000) / 10;

/** Picks the single most important sentence for the top of the Overview. Text comes from i18n by key. */
export function buildHeadline(input: HeadlineInput): Headline {
    const { groupConversion, branches, revenueAttainment, staleCount } = input;

    if (groupConversion !== null && groupConversion > 0) {
        const lagging = branches
            .filter(
                (b) =>
                    b.leads >= MIN_LEADS_FOR_COMPARISON &&
                    b.conversion !== null &&
                    b.conversion < groupConversion * LAGGING_CONVERSION_RATIO,
            )
            .sort((a, b) => (a.conversion ?? 0) - (b.conversion ?? 0))[0];
        if (lagging) {
            return {
                key: 'headline.branchLagging',
                params: {
                    branch: lagging.name,
                    conversion: pct(lagging.conversion ?? 0),
                    groupConversion: pct(groupConversion),
                    leads: lagging.leads,
                    units: lagging.units,
                },
            };
        }
    }
    if (revenueAttainment !== null && revenueAttainment < HEALTH_THRESHOLDS.warn) {
        return { key: 'headline.behindTarget', params: { attainment: pct(revenueAttainment) } };
    }
    if (staleCount > 0) return { key: 'headline.staleLeads', params: { count: staleCount } };
    return { key: 'headline.onTrack', params: {} };
}
