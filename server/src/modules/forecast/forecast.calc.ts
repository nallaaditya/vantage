import { FUNNEL_STAGES, LeadStatus } from '../../shared/enums/lead.enum';

/** A stage's history: of the leads that reached it and are now settled, how many ended up delivered. */
export interface StageHistory {
    reached: number;
    delivered: number;
}

/** Fewer settled leads than this and a branch's own rate is too noisy to trust. */
export const MIN_SETTLED_FOR_OWN_RATE = 10;

export const OPEN_STAGES: readonly LeadStatus[] = FUNNEL_STAGES.filter(
    (s) => s !== LeadStatus.Delivered,
);

const rate = (h?: StageHistory): number | null =>
    h && h.reached > 0 ? h.delivered / h.reached : null;

export interface OpenStage {
    status: LeadStatus;
    count: number;
    value: number;
}

/**
 * Expected revenue from the open pipeline: each lead's value times the chance that a lead at its
 * stage ends up delivered. The chance is the branch's own history when there is enough of it,
 * otherwise the group's. `basis` says which one carried the number.
 */
export function weightedPipeline(
    open: OpenStage[],
    own: Map<string, StageHistory>,
    group: Map<string, StageHistory>,
): { value: number; basis: 'own' | 'group' } {
    let value = 0;
    let usedGroup = false;
    for (const stage of open) {
        const mine = own.get(stage.status);
        const useOwn = mine !== undefined && mine.reached >= MIN_SETTLED_FOR_OWN_RATE;
        const p = rate(useOwn ? mine : group.get(stage.status)) ?? 0;
        if (!useOwn && stage.count > 0) usedGroup = true;
        value += stage.value * p;
    }
    return { value, basis: usedGroup ? 'group' : 'own' };
}

/** Average daily delivered revenue over the window, projected over `days`. */
export const runRate = (revenue: number, windowDays: number, days = 30): number =>
    windowDays > 0 ? (revenue / windowDays) * days : 0;
