import { Test } from '@nestjs/testing';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { Client } from 'pg';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { parseEnv } from '../../src/config/env';
import { StorageService } from '../../src/core/storage/storage.service';
import { MemoryStorage } from './memory-storage';

const ADMIN_URL =
    process.env.TEST_ADMIN_DATABASE_URL ?? 'postgresql://vantage:vantage@localhost:5432/postgres';
const TEST_DB = 'vantage_test';

/** Creates the throwaway test database once, so tests never touch the dev data. */
async function ensureTestDatabase(): Promise<string> {
    const admin = new Client({ connectionString: ADMIN_URL });
    await admin.connect();
    try {
        const { rowCount } = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [
            TEST_DB,
        ]);
        if (!rowCount) await admin.query(`CREATE DATABASE ${TEST_DB}`);
    } finally {
        await admin.end();
    }
    const url = new URL(ADMIN_URL);
    url.pathname = `/${TEST_DB}`;
    return url.toString();
}

export async function createTestApp(): Promise<NestFastifyApplication> {
    process.env.DATABASE_URL = await ensureTestDatabase();
    process.env.LOG_LEVEL = 'silent';
    process.env.NODE_ENV = 'test';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(StorageService)
        .useValue(new MemoryStorage())
        .compile();
    const app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await configureApp(app, parseEnv());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    return app;
}

export function memoryStorage(app: NestFastifyApplication): MemoryStorage {
    return app.get(StorageService) as MemoryStorage;
}
