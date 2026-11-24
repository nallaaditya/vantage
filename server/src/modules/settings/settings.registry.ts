import { z } from 'zod';
import { DEFAULT_STALE_DAYS } from '../../shared/constants/metrics.constants';

/**
 * Account settings: shared by everyone using the workspace and stored in the database.
 * (Settings that belong to one person's device, such as theme and language, live in the browser.)
 * Adding a setting means adding one line here and its default.
 */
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
};

export const settingsSchema = z.object(settingsShape);
export type Settings = z.infer<typeof settingsSchema>;
export const settingsPatchSchema = settingsSchema.partial();

export const SETTING_DEFAULTS: Settings = {
    staleDays: DEFAULT_STALE_DAYS,
    asOf: null,
    currencyOverrides: {},
};
