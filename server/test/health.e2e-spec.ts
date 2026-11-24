import { Test } from '@nestjs/testing';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { API_PREFIX, configureApp } from '../src/app.setup';
import { parseEnv } from '../src/config/env';

describe('Health (e2e)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    process.env.LOG_LEVEL = 'silent';
    process.env.NODE_ENV = 'test';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await configureApp(app, parseEnv());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health returns ok', async () => {
    const res = await request(app.getHttpServer()).get(`/${API_PREFIX}/health`).expect(200);
    expect(res.body.status).toBe('ok');
    expect(typeof res.body.uptimeSeconds).toBe('number');
  });

  it('unknown route returns the shared error shape', async () => {
    const res = await request(app.getHttpServer()).get(`/${API_PREFIX}/nope`).expect(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.error.messageKey).toBe('errors.NOT_FOUND');
    expect(res.body.error.requestId).toBeTruthy();
  });

  it('serves the Swagger JSON', async () => {
    const res = await request(app.getHttpServer()).get('/docs-json').expect(200);
    expect(res.body.info.title).toBe('Vantage API');
    expect(res.body.paths[`/${API_PREFIX}/health`]).toBeDefined();
  });
});
