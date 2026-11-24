import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { JobsService } from '../src/modules/jobs/jobs.service';
import { JobType } from '../src/modules/jobs/jobs.types';
import { ApiException } from '../src/core/http/api-exception';
import { ErrorCode } from '../src/shared/enums/error-code.enum';
import { createTestApp, memoryStorage } from './support/test-app';

describe('jobs', () => {
    let app: NestFastifyApplication;
    let jobs: JobsService;
    beforeAll(async () => {
        app = await createTestApp();
        jobs = app.get(JobsService);
    });
    afterAll(() => app.close());

    const http = () => request(app.getHttpServer());
    async function finished(id: string) {
        for (let i = 0; i < 50; i++) {
            const res = await http().get(`/api/v1/jobs/${id}`).expect(200);
            if (res.body.status === 'succeeded' || res.body.status === 'failed') return res.body;
            await new Promise((r) => setTimeout(r, 40));
        }
        throw new Error('job did not finish');
    }

    it('runs a job, records progress and lets the file be downloaded', async () => {
        jobs.register(JobType.ExportLeads, async (ctx) => {
            ctx.progress(7);
            memoryStorage(app).seed('exports/test.json', Buffer.from('[]'));
            return {
                result: { rows: 7 },
                file: { key: 'exports/test.json', name: 'leads.json' },
            };
        });
        const job = await jobs.enqueue(JobType.ExportLeads, 'Export', {});
        const done = await finished(job.id);
        expect(done.status).toBe('succeeded');
        expect(done.rowsDone).toBe(7);
        expect(done.result).toEqual({ rows: 7 });

        const dl = await http().get(`/api/v1/jobs/${job.id}/download`).expect(200);
        expect(dl.body.fileName).toBe('leads.json');
        expect(dl.body.url).toContain('exports/test.json');

        const list = await http().get('/api/v1/jobs').expect(200);
        expect(list.body.items.map((j: { id: string }) => j.id)).toContain(job.id);

        await http().delete(`/api/v1/jobs/${job.id}`).expect(204);
        expect(memoryStorage(app).files.has('exports/test.json')).toBe(false);
    });

    it('records a typed error code when a job fails', async () => {
        jobs.register(JobType.ImportLeads, () =>
            Promise.reject(new ApiException(ErrorCode.FILE_UNREADABLE)),
        );
        const job = await jobs.enqueue(JobType.ImportLeads, 'Import', {});
        const done = await finished(job.id);
        expect(done.status).toBe('failed');
        expect(done.errorCode).toBe('FILE_UNREADABLE');
        await http().get(`/api/v1/jobs/${job.id}/download`).expect(409);
    });
});
