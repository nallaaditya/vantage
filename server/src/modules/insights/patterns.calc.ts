export function calcRatio(a: number, b: number): number | null {
    return b === 0 ? null : a / b;
}

/** How much to trust a pattern, from how many past deals it rests on. */
export function confidenceFor(evidence: number): 'high' | 'medium' | 'low' {
    return evidence >= 20 ? 'high' : evidence >= 10 ? 'medium' : 'low';
}

/** The mitigation that matches a loss reason; anything unfamiliar gets a review step. */
const REASON_STEPS: Record<string, string[]> = {
    'Financing not approved': ['altLenders', 'longerTenure', 'financeDesk'],
    'Unresponsive after follow-up': ['otherChannel', 'callList', 'reassign'],
    'Better offer elsewhere': ['counterOffer', 'valueSelling', 'reviewPricing'],
    'Dissatisfied with test drive': ['testDriveReview', 'pairWithTop', 'followUpFast'],
    'Chose competitor brand': ['valueSelling', 'reviewPricing', 'followUpFast'],
};
export const stepsForReason = (reason: string): string[] =>
    REASON_STEPS[reason] ?? ['reviewLosses', 'pairWithTop'];

export interface LossRow {
    branchId: string;
    branchName: string;
    reason: string;
    n: number;
    value: number;
}

/** A reason must be this many times as common in a branch as in the whole group... */
const CONCENTRATION = 1.5;
/** ...make up at least this share of the branch's losses... */
const MIN_REASON_SHARE = 0.3;
/** ...and rest on at least this many lost deals. */
export const MIN_EVIDENCE = 5;

/** Branch and reason pairs where one reason is far more common in that branch than in the group. */
export function concentratedLosses(
    lost: LossRow[],
): Array<LossRow & { share: number; groupShare: number }> {
    const groupTotal = lost.reduce((n, r) => n + Number(r.n), 0);
    const byReason = new Map<string, number>();
    const byBranch = new Map<string, number>();
    for (const r of lost) {
        byReason.set(r.reason, (byReason.get(r.reason) ?? 0) + Number(r.n));
        byBranch.set(r.branchId, (byBranch.get(r.branchId) ?? 0) + Number(r.n));
    }
    const out: Array<LossRow & { share: number; groupShare: number }> = [];
    for (const r of lost) {
        const n = Number(r.n);
        const share = n / (byBranch.get(r.branchId) ?? 1);
        const groupShare = (byReason.get(r.reason) ?? 0) / (groupTotal || 1);
        if (n >= MIN_EVIDENCE && share >= MIN_REASON_SHARE && share >= groupShare * CONCENTRATION) {
            out.push({ ...r, n, share, groupShare });
        }
    }
    return out;
}
