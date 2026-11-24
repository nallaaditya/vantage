import { HEALTH_THRESHOLDS } from '../../shared/constants/metrics.constants';
import { Rules, SETTING_DEFAULTS } from '../settings/settings.registry';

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

export function healthFor(
    attainment: number | null,
    health: { good: number; warn: number } = HEALTH_THRESHOLDS,
): Health {
    if (attainment === null) return 'neutral';
    if (attainment >= health.good) return 'good';
    if (attainment >= health.warn) return 'warn';
    return 'bad';
}

/**
 * Ranks values against each other: the best third is good, the worst third bad, the rest warn.
 * Used when targets cannot be trusted, so that not everything shows as act-now.
 */
export function relativeHealth(values: Array<number | null>): Health[] {
    const ranked = values
        .map((v, i) => ({ v, i }))
        .filter((x): x is { v: number; i: number } => x.v !== null)
        .sort((a, b) => b.v - a.v);
    const out: Health[] = values.map(() => 'neutral');
    if (ranked.length < 2) return out;
    const third = Math.ceil(ranked.length / 3);
    ranked.forEach((x, rank) => {
        out[x.i] = rank < third ? 'good' : rank >= ranked.length - third ? 'bad' : 'warn';
    });
    return out;
}

export interface HeadlineInput {
    groupConversion: number | null;
    revenueAttainment: number | null;
    staleCount: number;
    rules?: Rules;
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
    const rules = input.rules ?? SETTING_DEFAULTS.rules;

    if (groupConversion !== null && groupConversion > 0) {
        const lagging = branches
            .filter(
                (b) =>
                    b.leads >= rules.minLeadsBranch &&
                    b.conversion !== null &&
                    b.conversion < groupConversion * rules.laggingRatio,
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
    if (
        rules.healthMode === 'target' &&
        revenueAttainment !== null &&
        revenueAttainment < rules.health.warn
    ) {
        return { key: 'headline.behindTarget', params: { attainment: pct(revenueAttainment) } };
    }
    if (staleCount > 0) return { key: 'headline.staleLeads', params: { count: staleCount } };
    return { key: 'headline.onTrack', params: {} };
}
