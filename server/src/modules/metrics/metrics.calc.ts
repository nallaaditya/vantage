import { HEALTH_THRESHOLDS } from '../../shared/constants/metrics.constants';
import { addDays, daysInMonth, diffDays } from '../../shared/dates';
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

export interface Pacing {
    elapsedDays: number;
    totalDays: number;
    /** Share of the period gone: where revenue should be if it grows evenly. */
    expectedShare: number;
    /** Revenue so far as a share of the period's target (null without a target). */
    actualShare: number | null;
    targetRevenue: number | null;
    projectedRevenue: number;
    projectedAttainment: number | null;
}

/**
 * "Day 24 of 30, you should be at 80%, you are at 62%": month-to-date against the whole month.
 * Only for a range inside one month; longer ranges have no single finish line.
 */
export function pacing(input: {
    from: string;
    to: string;
    asOf: string;
    revenue: number;
    monthTarget: number | null;
}): Pacing | null {
    const { from, to, asOf, revenue, monthTarget } = input;
    if (from.slice(0, 7) !== to.slice(0, 7)) return null;
    const monthStart = `${from.slice(0, 7)}-01`;
    const monthEnd = addDays(monthStart, daysInMonth(monthStart) - 1);
    const totalDays = diffDays(from, monthEnd) + 1;
    const last = to < asOf ? to : asOf;
    const elapsedDays = Math.min(Math.max(diffDays(from, last) + 1, 1), totalDays);
    const projectedRevenue = (revenue / elapsedDays) * totalDays;
    return {
        elapsedDays,
        totalDays,
        expectedShare: elapsedDays / totalDays,
        actualShare: ratio(revenue, monthTarget),
        targetRevenue: monthTarget,
        projectedRevenue,
        projectedAttainment: ratio(projectedRevenue, monthTarget),
    };
}

export interface GapDrivers {
    /** Rupees of the revenue change that came from more (or fewer) leads. */
    volume: number;
    /** ...from turning a different share of leads into deliveries. */
    conversion: number;
    /** ...from a different average deal size. */
    dealValue: number;
    total: number;
}

/**
 * Revenue = leads x (units / leads) x (revenue / units). Splits the change against the previous
 * period one factor at a time, so the three parts add up to the total exactly.
 */
export function gapDrivers(
    cur: { leads: number; units: number; revenue: number },
    prev: { leads: number; units: number; revenue: number },
): GapDrivers | null {
    if (!prev.leads || !prev.units || !cur.leads || !cur.units) return null;
    const c0 = prev.units / prev.leads;
    const c1 = cur.units / cur.leads;
    const d0 = prev.revenue / prev.units;
    const d1 = cur.revenue / cur.units;
    return {
        volume: (cur.leads - prev.leads) * c0 * d0,
        conversion: cur.leads * (c1 - c0) * d0,
        dealValue: cur.leads * c1 * (d1 - d0),
        total: cur.revenue - prev.revenue,
    };
}

export type RankMetric = 'revenue' | 'units' | 'conversion' | 'avgDays';

/** One measure out of a group's totals. Conversion and days to deliver can be missing. */
export function measure(
    row: {
        leads: number;
        cohortDelivered: number;
        units: number;
        revenue: number;
        avgDays: number | null;
    },
    metric: RankMetric,
): number | null {
    switch (metric) {
        case 'revenue':
            return row.revenue;
        case 'units':
            return row.units;
        case 'conversion':
            return ratio(row.cohortDelivered, row.leads);
        case 'avgDays':
            return row.avgDays;
    }
}
