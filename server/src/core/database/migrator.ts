import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Pool } from 'pg';

/** server/db/migrations, resolved the same way from src/ (tests) and dist/ (production). */
export const MIGRATIONS_DIR = join(__dirname, '../../../db/migrations');

/**
 * Plain SQL migrations: files named NNN_name.sql run once, in order, each in its own transaction.
 * Applied names are recorded in schema_migrations. Returns the names applied in this run.
 */
export async function runMigrations(pool: Pool, dir = MIGRATIONS_DIR): Promise<string[]> {
    await pool.query(
        `CREATE TABLE IF NOT EXISTS schema_migrations (
       name text PRIMARY KEY,
       applied_at timestamptz NOT NULL DEFAULT now()
     )`,
    );
    const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
    const done = new Set(
        (await pool.query<{ name: string }>('SELECT name FROM schema_migrations')).rows.map(
            (r) => r.name,
        ),
    );

    const applied: string[] = [];
    for (const file of files) {
        if (done.has(file)) continue;
        const sql = await readFile(join(dir, file), 'utf8');
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            await client.query(sql);
            await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
            await client.query('COMMIT');
            applied.push(file);
        } catch (err) {
            await client.query('ROLLBACK');
            throw new Error(`Migration ${file} failed: ${(err as Error).message}`, { cause: err });
        } finally {
            client.release();
        }
    }
    return applied;
}
