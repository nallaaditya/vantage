import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { createTestApp, memoryStorage } from './support/test-app';

describe('files (signed multipart upload)', () => {
    let app: NestFastifyApplication;
    beforeAll(async () => {
        app = await createTestApp();
    });
    afterAll(() => app.close());

    const http = () => request(app.getHttpServer());

    it('signs one URL per 8 MiB part and finishes once the object is stored', async () => {
        const size = 9 * 1024 * 1024;
        const created = await http()
            .post('/api/v1/files/uploads')
            .send({ fileName: 'my leads.xlsx', sizeBytes: size })
            .expect(201);
        expect(created.body.parts).toHaveLength(2);
        expect(created.body.partSizeBytes).toBe(8 * 1024 * 1024);
        expect(created.body.status).toBe('pending');

        const stored = await http().get(`/api/v1/files/uploads/${created.body.id}`).expect(200);
        expect(stored.body.fileName).toBe('my leads.xlsx');

        // the browser would PUT each part to S3; the test stores the object directly
        const key = created.body.parts[0].url.replace('memory://', '').split('?')[0];
        memoryStorage(app).seed(key, Buffer.alloc(size));

        const done = await http()
            .post(`/api/v1/files/uploads/${created.body.id}/complete`)
            .send({
                parts: [
                    { partNumber: 1, etag: 'a' },
                    { partNumber: 2, etag: 'b' },
                ],
            })
            .expect(200);
        expect(done.body.status).toBe('ready');
    });

    it('rejects a completion whose stored size does not match', async () => {
        const created = await http()
            .post('/api/v1/files/uploads')
            .send({ fileName: 'a.xlsx', sizeBytes: 100 })
            .expect(201);
        const key = created.body.parts[0].url.replace('memory://', '').split('?')[0];
        memoryStorage(app).seed(key, Buffer.alloc(10));
        const res = await http()
            .post(`/api/v1/files/uploads/${created.body.id}/complete`)
            .send({ parts: [{ partNumber: 1, etag: 'a' }] })
            .expect(400);
        expect(res.body.error.code).toBe('UPLOAD_INCOMPLETE');
    });

    it('refuses files over the size limit', async () => {
        await http()
            .post('/api/v1/files/uploads')
            .send({ fileName: 'big.xlsx', sizeBytes: 500 * 1024 * 1024 })
            .expect(400);
    });
});
