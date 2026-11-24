import { Injectable, OnModuleInit } from '@nestjs/common';
import { DatabaseService } from '../../core/database/database.service';
import { SETTING_DEFAULTS, Settings, settingsShape } from './settings.registry';

type Plain = Record<string, unknown>;
const isPlain = (v: unknown): v is Plain =>
    typeof v === 'object' && v !== null && !Array.isArray(v);

/** Objects merge key by key (so a setting that gains a field keeps older stored values); everything else is replaced. */
function deepMerge(base: unknown, over: unknown): unknown {
    if (!isPlain(base) || !isPlain(over)) return over === undefined ? base : over;
    const out: Plain = { ...base };
    for (const [k, v] of Object.entries(over)) out[k] = deepMerge(base[k], v);
    return out;
}

const KEYS = Object.keys(settingsShape) as Array<keyof Settings>;

@Injectable()
export class SettingsService implements OnModuleInit {
    constructor(private readonly db: DatabaseService) {}

    /** Writes any missing setting with its default, so the defaults exist as editable rows. */
    async onModuleInit() {
        await this.seedDefaults();
    }

    private async seedDefaults() {
        for (const key of KEYS) {
            await this.db.query(
                `INSERT INTO app_settings (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO NOTHING`,
                [key, JSON.stringify(SETTING_DEFAULTS[key])],
            );
        }
    }

    /** Stored values over the defaults. A stored value that no longer validates falls back to its own default only. */
    async get(): Promise<Settings> {
        const rows = await this.db.query<{ key: string; value: unknown }>(
            'SELECT key, value FROM app_settings',
        );
        const stored = new Map(rows.map((r) => [r.key, r.value]));
        const out: Record<string, unknown> = {};
        for (const key of KEYS) {
            const merged = deepMerge(SETTING_DEFAULTS[key], stored.get(key));
            const parsed = settingsShape[key].safeParse(merged);
            out[key] = parsed.success ? parsed.data : SETTING_DEFAULTS[key];
        }
        return out as Settings;
    }

    async update(patch: Partial<Settings>): Promise<Settings> {
        await this.db.transaction(async (client) => {
            for (const [key, value] of Object.entries(patch)) {
                await client.query(
                    `INSERT INTO app_settings (key, value) VALUES ($1, $2::jsonb)
           ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
                    [key, JSON.stringify(value)],
                );
            }
        });
        return this.get();
    }

    /** Puts one setting (or all, when no key is given) back to its default. */
    async reset(key?: keyof Settings): Promise<Settings> {
        await this.db.query(
            key ? 'DELETE FROM app_settings WHERE key = $1' : 'DELETE FROM app_settings',
            key ? [key] : [],
        );
        await this.seedDefaults();
        return this.get();
    }
}
