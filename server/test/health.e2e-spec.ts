import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { API_PREFIX } from '../src/app.setup';
import { createTestApp } from './support/test-app';

describe('Health (e2e)', () => {
    let app: NestFastifyApplication;

    beforeAll(async () => {
        app = await createTestApp();
    });

    afterAll(async () => {
        await app.close();
    });

    it('GET /health reports the app and the database', async () => {
        const res = await request(app.getHttpServer()).get(`/${API_PREFIX}/health`).expect(200);
        expect(res.body.status).toBe('ok');
        expect(res.body.database).toBe('up');
    });

    it('lets the browser use PUT and DELETE across origins (saving settings and reports)', async () => {
        for (const method of ['PUT', 'DELETE']) {
            const res = await request(app.getHttpServer())
                .options(`/${API_PREFIX}/settings`)
                .set('Origin', 'http://localhost:5173')
                .set('Access-Control-Request-Method', method)
                .set('Access-Control-Request-Headers', 'content-type')
                .expect(204);
            expect(res.headers['access-control-allow-methods']).toContain(method);
        }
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
