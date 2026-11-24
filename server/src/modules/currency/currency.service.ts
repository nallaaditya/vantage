import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../../core/database/database.service';
import { SettingsService } from '../settings/settings.service';

/** Currencies the app can show money in (one per supported language market, plus the dollar and pound). */
export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'JPY', 'CNY', 'KRW', 'AED'] as const;

const TTL_MS = 12 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 5000;

type Rates = Record<string, number>;
interface Snapshot {
    rates: Rates;
    source: string;
    date: string;
    fetchedAt: Date;
}

/** Each returns units of currency per 1 rupee, or throws. Tried in order. */
const PROVIDERS: Array<{ id: string; fetch: () => Promise<{ rates: Rates; date: string }> }> = [
    {
        id: 'open.er-api.com',
        fetch: async () => {
            const body = await getJson('https://open.er-api.com/v6/latest/INR');
            if (body.result !== 'success') throw new Error('provider reported failure');
            return {
                rates: body.rates as Rates,
                date: new Date(String(body.time_last_update_utc)).toISOString().slice(0, 10),
            };
        },
    },
    {
        id: 'frankfurter.dev',
        fetch: async () => {
            const body = await getJson(
                `https://api.frankfurter.dev/v1/latest?base=INR&symbols=${CURRENCIES.filter((c) => c !== 'INR').join(',')}`,
            );
            return { rates: { INR: 1, ...(body.rates as Rates) }, date: String(body.date) };
        },
    },
];

async function getJson(url: string): Promise<Record<string, unknown>> {
    const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as Record<string, unknown>;
}

@Injectable()
export class CurrencyService {
    private readonly logger = new Logger(CurrencyService.name);

    constructor(
        private readonly db: DatabaseService,
        private readonly settings: SettingsService,
    ) {}

    private async cached(): Promise<Snapshot | null> {
        const rows = await this.db.query<{
            rates: Rates;
            source: string;
            date: string;
            fetchedAt: Date;
        }>(
            `SELECT rates, source, rates_date::text AS date, fetched_at AS "fetchedAt"
       FROM fx_rates WHERE base = 'INR'`,
        );
        return rows[0] ?? null;
    }

    /** Fresh rates from the free open endpoint, with a backup provider; the last good copy if both fail. */
    private async snapshot(): Promise<Snapshot | null> {
        const cached = await this.cached();
        if (cached && Date.now() - cached.fetchedAt.getTime() < TTL_MS) return cached;
        for (const provider of PROVIDERS) {
            try {
                const { rates, date } = await provider.fetch();
                const picked: Rates = Object.fromEntries(
                    CURRENCIES.filter((c) => typeof rates[c] === 'number').map((c) => [
                        c,
                        rates[c],
                    ]),
                );
                await this.db.query(
                    `INSERT INTO fx_rates (base, rates, source, rates_date, fetched_at)
           VALUES ('INR', $1::jsonb, $2, $3::date, now())
           ON CONFLICT (base) DO UPDATE SET rates = EXCLUDED.rates, source = EXCLUDED.source,
             rates_date = EXCLUDED.rates_date, fetched_at = now()`,
                    [JSON.stringify(picked), provider.id, date],
                );
                return { rates: picked, source: provider.id, date, fetchedAt: new Date() };
            } catch (err) {
                this.logger.warn(`${provider.id} failed: ${(err as Error).message}`);
            }
        }
        return cached;
    }

    /**
     * Units of each currency per 1 rupee. A manual rate (rupees per unit) set in Settings wins over the live one.
     * With no live data and no override, only INR is returned and the app keeps showing rupees.
     */
    async rates() {
        const [snap, { currencyOverrides }] = await Promise.all([
            this.snapshot(),
            this.settings.get(),
        ]);
        const items = CURRENCIES.map((code) => {
            const override = currencyOverrides[code];
            const live = snap?.rates[code];
            const rate = code === 'INR' ? 1 : override ? 1 / override : live;
            return rate ? { code, rate, overridden: !!override && code !== 'INR' } : null;
        }).filter(
            (r): r is { code: (typeof CURRENCIES)[number]; rate: number; overridden: boolean } =>
                !!r,
        );
        return {
            base: 'INR' as const,
            date: snap?.date ?? null,
            source: snap?.source ?? null,
            items,
        };
    }
}
