import { z } from 'zod';
import {
    DEFAULT_STALE_DAYS,
    FIXABLE_LOSS_REASONS,
    HEALTH_THRESHOLDS,
    LAGGING_CONVERSION_RATIO,
    MIN_LEADS_FOR_COMPARISON,
    MIN_LEADS_FOR_REP_COMPARISON,
} from '../../shared/constants/metrics.constants';

/**
 * Account settings: shared by everyone using the workspace and stored in the database.
 * (Settings that belong to one person's device, such as theme and language, live in the browser.)
 * Adding a setting means adding one line here and its default.
 */
const hexColor = z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullable();
const statusLabel = z.string().trim().min(1).max(24).nullable();

/** The business rules behind every status, flag and alert. Each client can tune them. */
export const rulesSchema = z.object({
    /** Share of target at which a number is healthy / needs watching; below `warn` is act-now. */
    health: z
        .object({ good: z.number().min(0.05).max(2), warn: z.number().min(0.05).max(2) })
        .refine((h) => h.warn <= h.good, { message: 'warn must not exceed good' }),
    /** `target`: judge against targets. `relative`: rank branches against each other. */
    healthMode: z.enum(['target', 'relative']),
    /** Lagging = conversion below this share of the group's. */
    laggingRatio: z.number().min(0.1).max(1),
    /** Fewest leads before a branch / rep is compared, so small samples raise no false alarm. */
    minLeadsBranch: z.number().int().min(1).max(1000),
    minLeadsRep: z.number().int().min(1).max(1000),
    /** Rupees at stake at which an alert is high / medium severity. */
    severity: z
        .object({ high: z.number().positive(), medium: z.number().positive() })
        .refine((s) => s.medium <= s.high, { message: 'medium must not exceed high' }),
    /** Share of deliveries running late above which delays are a high-severity problem. */
    highDelayShare: z.number().min(0.05).max(1),
    /** Share of open leads gone quiet at which "going cold" needs watching / action. */
    staleShare: z
        .object({ warn: z.number().min(0.01).max(1), bad: z.number().min(0.01).max(1) })
        .refine((s) => s.warn <= s.bad, { message: 'warn must not exceed bad' }),
    /** Realistic share of the rupees at stake that acting on each kind of alert wins back. */
    recoveryRates: z.object({
        stale_leads: z.number().min(0).max(1),
        overdue_deals: z.number().min(0).max(1),
        lagging_branch: z.number().min(0).max(1),
        lagging_rep: z.number().min(0).max(1),
        fixable_losses: z.number().min(0).max(1),
        delivery_delays: z.number().min(0).max(1),
        behind_target: z.number().min(0).max(1),
    }),
    /** How many best / weakest performers the top and bottom views show. */
    topN: z.number().int().min(1).max(10),
    bottomN: z.number().int().min(1).max(10),
    /** Loss reasons the dealership can influence. */
    fixableLossReasons: z.array(z.string().trim().min(1).max(80)).max(30),
});
export type Rules = z.infer<typeof rulesSchema>;

/** How statuses look. `null` keeps the built-in (translated) label or theme colour. */
export const appearanceSchema = z.object({
    labels: z.object({
        good: statusLabel,
        warn: statusLabel,
        bad: statusLabel,
        neutral: statusLabel,
    }),
    colors: z.object({ good: hexColor, warn: hexColor, bad: hexColor }),
});
export type Appearance = z.infer<typeof appearanceSchema>;

/** What the AI is asked for a summary. `{scope}` is replaced by the branch, rep or group being summarised. */
export const DEFAULT_BRIEFING_PROMPT =
    'Brief the CEO on {scope}: how it is doing overall, the 3 to 5 things that matter most (good and bad), and what to do this week.';

/** How the AI writes. The accuracy rules (only use the computed facts) are not part of this and cannot be switched off. */
export const aiSchema = z.object({
    maxWords: z.number().int().min(100).max(1500),
    briefingPrompt: z.string().trim().min(10).max(600),
    extraInstructions: z.string().trim().max(1500),
});

export const KPI_IDS = ['revenue', 'units', 'leads', 'conversion', 'avgDays', 'atRisk'] as const;

/**
 * What the Overview shows and in what order. Widget ids are free text so that saved reports can
 * join later; the client ignores ids it does not know and appends widgets it has that are missing.
 */
export const dashboardSchema = z.object({
    widgets: z
        .array(
            z.object({
                id: z.string().min(1).max(64),
                visible: z.boolean(),
                width: z.enum(['half', 'full']),
            }),
        )
        .max(60),
    kpis: z.array(z.object({ id: z.enum(KPI_IDS), visible: z.boolean() })).max(KPI_IDS.length),
});
export type Dashboard = z.infer<typeof dashboardSchema>;

export const settingsShape = {
    staleDays: z.number().int().min(1).max(90),
    asOf: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .nullable(),
    /** Manual exchange rates: how many rupees one unit of the currency is worth, e.g. { USD: 84.5 }. */
    currencyOverrides: z.record(
        z.string().regex(/^[A-Z]{3}$/),
        z.number().positive().max(1_000_000),
    ),
    rules: rulesSchema,
    appearance: appearanceSchema,
    dashboard: dashboardSchema,
    ai: aiSchema,
};

export const settingsSchema = z.object(settingsShape);
export type Settings = z.infer<typeof settingsSchema>;
export const settingsPatchSchema = settingsSchema.partial();

export const SETTING_DEFAULTS: Settings = {
    staleDays: DEFAULT_STALE_DAYS,
    asOf: null,
    currencyOverrides: {},
    rules: {
        health: { ...HEALTH_THRESHOLDS },
        healthMode: 'target',
        laggingRatio: LAGGING_CONVERSION_RATIO,
        minLeadsBranch: MIN_LEADS_FOR_COMPARISON,
        minLeadsRep: MIN_LEADS_FOR_REP_COMPARISON,
        severity: { high: 10_000_000, medium: 3_000_000 },
        highDelayShare: 0.4,
        topN: 3,
        bottomN: 3,
        staleShare: { warn: 0.25, bad: 0.5 },
        recoveryRates: {
            stale_leads: 0.3,
            overdue_deals: 0.5,
            lagging_branch: 0.25,
            lagging_rep: 0.25,
            fixable_losses: 0.2,
            delivery_delays: 0.1,
            behind_target: 0,
        },
        fixableLossReasons: [...FIXABLE_LOSS_REASONS],
    },
    ai: { maxWords: 400, briefingPrompt: DEFAULT_BRIEFING_PROMPT, extraInstructions: '' },
    dashboard: {
        widgets: [
            { id: 'headline', visible: true, width: 'full' },
            { id: 'pace', visible: true, width: 'full' },
            { id: 'kpis', visible: true, width: 'full' },
            { id: 'chart', visible: true, width: 'half' },
            { id: 'actions', visible: true, width: 'half' },
            { id: 'drivers', visible: true, width: 'half' },
            { id: 'leaks', visible: true, width: 'half' },
            { id: 'heatmap', visible: true, width: 'full' },
            { id: 'briefing', visible: true, width: 'full' },
        ],
        kpis: KPI_IDS.map((id) => ({ id, visible: true })),
    },
    appearance: {
        labels: { good: null, warn: null, bad: null, neutral: null },
        colors: { good: null, warn: null, bad: null },
    },
};
