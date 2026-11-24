import { HttpStatus, Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { DatabaseService } from '../../core/database/database.service';
import { ApiException } from '../../core/http/api-exception';
import { StorageService } from '../../core/storage/storage.service';
import { ErrorCode } from '../../shared/enums/error-code.enum';
import { JobHandler, JobRow, JobStatus, JobType } from './jobs.types';

const COLUMNS = `id, type, title, status, params, rows_done AS "rowsDone", result,
  error_code AS "errorCode", error_detail AS "errorDetail", file_key AS "fileKey",
  file_name AS "fileName", created_at AS "createdAt", started_at AS "startedAt",
  finished_at AS "finishedAt", expires_at AS "expiresAt"`;

/** How often progress is written to the database while a job runs. */
const PROGRESS_EVERY_MS = 1000;

/**
 * Runs imports and exports in the background, one at a time, inside this process.
 * Jobs live in Postgres, so a restart marks the interrupted one as failed and carries on with the queue.
 * ponytail: swap for a real queue (SQS, BullMQ) when more than one API instance runs.
 */
@Injectable()
export class JobsService implements OnApplicationBootstrap {
    private readonly logger = new Logger(JobsService.name);
    private readonly handlers = new Map<JobType, JobHandler>();
    private draining = false;

    constructor(
        private readonly db: DatabaseService,
        private readonly storage: StorageService,
    ) {}

    register(type: JobType, handler: JobHandler): void {
        this.handlers.set(type, handler);
    }

    async onApplicationBootstrap(): Promise<void> {
        await this.db.query(
            `UPDATE jobs SET status = 'failed', error_code = 'INTERNAL_ERROR',
         error_detail = 'Server restarted while the job was running', finished_at = now()
       WHERE status = 'running'`,
        );
        void this.drain();
    }

    async enqueue(type: JobType, title: string, params: Record<string, unknown>): Promise<JobRow> {
        const rows = await this.db.query<JobRow>(
            `INSERT INTO jobs (type, title, status, params) VALUES ($1, $2, 'queued', $3::jsonb)
       RETURNING ${COLUMNS}`,
            [type, title, JSON.stringify(params)],
        );
        void this.drain();
        return rows[0];
    }

    async get(id: string): Promise<JobRow> {
        const rows = await this.db.query<JobRow>(`SELECT ${COLUMNS} FROM jobs WHERE id = $1`, [id]);
        if (!rows[0]) throw new ApiException(ErrorCode.NOT_FOUND, HttpStatus.NOT_FOUND);
        return rows[0];
    }

    async list(limit = 50): Promise<JobRow[]> {
        await this.sweepExpired();
        return this.db.query<JobRow>(
            `SELECT ${COLUMNS} FROM jobs ORDER BY created_at DESC LIMIT $1`,
            [limit],
        );
    }

    async downloadUrl(id: string): Promise<{ url: string; fileName: string }> {
        const job = await this.get(id);
        if (!job.fileKey || !job.fileName) {
            throw new ApiException(ErrorCode.JOB_NOT_READY, HttpStatus.CONFLICT);
        }
        return {
            url: await this.storage.presignDownload(job.fileKey, job.fileName),
            fileName: job.fileName,
        };
    }

    async remove(id: string): Promise<void> {
        const job = await this.get(id);
        if (job.status === JobStatus.Running) {
            throw new ApiException(ErrorCode.JOB_NOT_READY, HttpStatus.CONFLICT);
        }
        if (job.fileKey) await this.storage.remove(job.fileKey).catch(() => undefined);
        await this.db.query('DELETE FROM jobs WHERE id = $1', [id]);
    }

    /** Expired jobs lose their row and their file (S3 lifecycle also expires files as a backstop). */
    private async sweepExpired(): Promise<void> {
        const gone = await this.db.query<{ fileKey: string | null }>(
            `DELETE FROM jobs WHERE expires_at < now() RETURNING file_key AS "fileKey"`,
        );
        await Promise.all(
            gone
                .filter((j) => j.fileKey)
                .map((j) => this.storage.remove(j.fileKey as string).catch(() => undefined)),
        );
    }

    private async drain(): Promise<void> {
        if (this.draining) return;
        this.draining = true;
        try {
            for (let job = await this.claim(); job; job = await this.claim()) await this.run(job);
        } catch (err) {
            this.logger.error(`Job loop stopped: ${(err as Error).message}`);
        } finally {
            this.draining = false;
        }
    }

    private async claim(): Promise<JobRow | undefined> {
        const rows = await this.db.query<JobRow>(
            `UPDATE jobs SET status = 'running', started_at = now()
       WHERE id = (SELECT id FROM jobs WHERE status = 'queued'
                   ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED)
       RETURNING ${COLUMNS}`,
        );
        return rows[0];
    }

    private async run(job: JobRow): Promise<void> {
        let lastWrite = 0;
        let pending = 0;
        const flush = () =>
            this.db.query('UPDATE jobs SET rows_done = $2 WHERE id = $1', [job.id, pending]);
        try {
            const handler = this.handlers.get(job.type);
            if (!handler) throw new Error(`No handler for job type ${job.type}`);
            const outcome = await handler({
                jobId: job.id,
                params: job.params,
                progress: (rowsDone) => {
                    pending = rowsDone;
                    if (Date.now() - lastWrite < PROGRESS_EVERY_MS) return;
                    lastWrite = Date.now();
                    void flush().catch(() => undefined);
                },
            });
            await this.db.query(
                `UPDATE jobs SET status = 'succeeded', rows_done = GREATEST($2, rows_done), result = $3::jsonb,
           file_key = $4, file_name = $5, finished_at = now() WHERE id = $1`,
                [
                    job.id,
                    pending,
                    JSON.stringify(outcome.result ?? {}),
                    outcome.file?.key ?? null,
                    outcome.file?.name ?? null,
                ],
            );
        } catch (err) {
            const code = err instanceof ApiException ? err.code : ErrorCode.INTERNAL_ERROR;
            if (!(err instanceof ApiException)) this.logger.error(err);
            await this.db.query(
                `UPDATE jobs SET status = 'failed', error_code = $2, error_detail = $3, finished_at = now()
         WHERE id = $1`,
                [job.id, code, (err as Error).message.slice(0, 500)],
            );
        }
    }
}
