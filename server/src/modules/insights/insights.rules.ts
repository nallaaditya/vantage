import { Severity } from '../../shared/enums/insight.enum';
import { SETTING_DEFAULTS } from '../settings/settings.registry';

/** Severity from the rupees at stake; the cut-offs are the account's `rules.severity`. */
export function severityForValue(
    value: number,
    cutoffs: { high: number; medium: number } = SETTING_DEFAULTS.rules.severity,
): Severity {
    if (value >= cutoffs.high) return Severity.High;
    if (value >= cutoffs.medium) return Severity.Medium;
    return Severity.Low;
}

import { InsightType } from '../../shared/enums/insight.enum';

/**
 * How soon a manager must act: lower comes first. The biggest structural gap leads, then money
 * sitting in the live pipeline, then individual coaching, then process leaks that already cost
 * money, then the target gap.
 */
const URGENCY: Record<InsightType, number> = {
    [InsightType.LaggingBranch]: 1,
    [InsightType.OverdueDeals]: 2,
    [InsightType.StaleLeads]: 2,
    [InsightType.LaggingRep]: 3,
    [InsightType.FixableLosses]: 4,
    [InsightType.DeliveryDelays]: 4,
    [InsightType.BehindTarget]: 5,
};

/** Most urgent first; within the same urgency, most rupees at stake first. */
export function rankInsights<T extends { type: InsightType; valueAtStake: number }>(
    items: T[],
): T[] {
    return [...items].sort(
        (a, b) => URGENCY[a.type] - URGENCY[b.type] || b.valueAtStake - a.valueAtStake,
    );
}

/**
 * Value of the sales a branch or rep missed by converting below the group rate:
 * (cars they would have sold at the group rate - cars they sold) x average deal value.
 */
export function missedSalesValue(
    leads: number,
    conversion: number,
    groupConversion: number,
    avgDealValue: number,
): { missedUnits: number; value: number } {
    const missedUnits = Math.max(0, Math.round(leads * (groupConversion - conversion)));
    return { missedUnits, value: missedUnits * avgDealValue };
}
