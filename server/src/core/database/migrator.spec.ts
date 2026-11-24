import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Pool } from 'pg';
import { runMigrations } from './migrator';

const url =
    process.env.TEST_ADMIN_DATABASE_URL ?? 'postgresql://vantage:vantage@localhost:5432/postgres';

describe('runMigrations', () => {
    const schema = `mig_${Date.now()}`;
    let pool: Pool;

    beforeAll(async () => {
        const admin = new Pool({ connectionString: url, max: 1 });
        await admin.query(`CREATE SCHEMA ${schema}`);
        await admin.end();
        pool = new Pool({ connectionString: url, max: 1, options: `-c search_path=${schema}` });
    });

    afterAll(async () => {
        await pool.query(`DROP SCHEMA ${schema} CASCADE`);
        await pool.end();
    });

    it('applies files in order, once, and rolls back a failing one', async () => {
        const dir = await mkdtemp(join(tmpdir(), 'mig-'));
        await writeFile(join(dir, '001_a.sql'), 'CREATE TABLE a (id int);');
        await writeFile(join(dir, '002_b.sql'), 'CREATE TABLE b (id int);');

        expect(await runMigrations(pool, dir)).toEqual(['001_a.sql', '002_b.sql']);
        expect(await runMigrations(pool, dir)).toEqual([]);

        await writeFile(join(dir, '003_bad.sql'), 'CREATE TABLE c (id int); SELECT nope();');
        await expect(runMigrations(pool, dir)).rejects.toThrow(/003_bad.sql/);
        const { rows } = await pool.query("SELECT to_regclass('c') AS t");
        expect(rows[0].t).toBeNull();
    });
});
