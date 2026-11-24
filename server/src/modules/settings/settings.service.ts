import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../core/database/database.service';
import { SETTING_DEFAULTS, Settings, settingsSchema } from './settings.registry';

@Injectable()
export class SettingsService {
    constructor(private readonly db: DatabaseService) {}

    /** Stored values over the defaults. A stored value that no longer validates falls back to its default. */
    async get(): Promise<Settings> {
        const rows = await this.db.query<{ key: string; value: unknown }>(
            'SELECT key, value FROM app_settings',
        );
        const merged = {
            ...SETTING_DEFAULTS,
            ...Object.fromEntries(rows.map((r) => [r.key, r.value])),
        };
        const parsed = settingsSchema.safeParse(merged);
        return parsed.success ? parsed.data : SETTING_DEFAULTS;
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
}
