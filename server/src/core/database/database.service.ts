import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Pool, PoolClient, QueryResultRow, types } from 'pg';
import { APP_ENV, AppEnv } from '../../config/env';
import { runMigrations } from './migrator';

// numeric and bigint arrive as numbers (rupee values and counts fit safely); dates stay 'YYYY-MM-DD'.
types.setTypeParser(1700, (v) => parseFloat(v));
types.setTypeParser(20, (v) => parseInt(v, 10));
types.setTypeParser(1082, (v) => v);

/**
 * RDS requires TLS but its certificate is not in Node's trust store, and newer `pg` treats
 * `sslmode=require` as full verification. So the flag is read here: encrypted, chain not verified.
 * ponytail: ship the RDS CA bundle and verify the chain if this ever holds real customer data.
 */
export function poolConfig(url: string): {
    connectionString: string;
    ssl?: { rejectUnauthorized: false };
} {
    const parsed = new URL(url);
    const mode = parsed.searchParams.get('sslmode');
    if (!mode || mode === 'disable') return { connectionString: url };
    parsed.searchParams.delete('sslmode');
    return { connectionString: parsed.toString(), ssl: { rejectUnauthorized: false } };
}

export type Queryable = Pick<Pool | PoolClient, 'query'>;

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(DatabaseService.name);
    readonly pool: Pool;

    constructor(@Inject(APP_ENV) private readonly env: AppEnv) {
        this.pool = new Pool({
            ...poolConfig(env.DATABASE_URL),
            max: env.DB_POOL_MAX,
            connectionTimeoutMillis: env.DB_CONNECT_TIMEOUT_MS,
        });
        this.pool.on('error', (err) => this.logger.error(`Idle client error: ${err.message}`));
    }

    async onModuleInit(): Promise<void> {
        if (this.env.AUTO_MIGRATE) {
            const applied = await runMigrations(this.pool);
            if (applied.length) this.logger.log(`Applied migrations: ${applied.join(', ')}`);
        }
    }

    async onModuleDestroy(): Promise<void> {
        await this.pool.end();
    }

    async query<T extends QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
        return (await this.pool.query<T>(sql, params)).rows;
    }

    /** Runs fn in one transaction; rolls back if it throws. */
    async transaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
        const client = await this.pool.connect();
        try {
            await client.query('BEGIN');
            const result = await fn(client);
            await client.query('COMMIT');
            return result;
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async ping(): Promise<boolean> {
        await this.pool.query('SELECT 1');
        return true;
    }
}
