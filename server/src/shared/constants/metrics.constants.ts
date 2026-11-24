/** Business rules for health and alerts. Kept here so they can later become user settings. */
export const HEALTH_THRESHOLDS = {
    /** Attainment at or above this is healthy */
    good: 0.9,
    /** Attainment at or above this needs watching; below is act-now */
    warn: 0.6,
} as const;

/** An open lead with no activity for this many days is "stale" */
export const DEFAULT_STALE_DAYS = 7;

/** A branch or rep is "lagging" when conversion is below this share of the group's */
export const LAGGING_CONVERSION_RATIO = 0.5;
/** ...and has at least this many leads, so small samples do not raise false alarms */
export const MIN_LEADS_FOR_COMPARISON = 20;
export const MIN_LEADS_FOR_REP_COMPARISON = 8;

/** Reasons the dealership can influence, as opposed to market reasons such as a competitor's offer. */
export const FIXABLE_LOSS_REASONS: readonly string[] = [
    'Financing not approved',
    'Unresponsive after follow-up',
];
