import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { JobStatus, JobType } from './jobs.types';

export const jobDto = z.object({
    id: z.uuid(),
    type: z.enum(JobType),
    title: z.string(),
    status: z.enum(JobStatus),
    rowsDone: z.number(),
    result: z.record(z.string(), z.unknown()).nullable(),
    errorCode: z.string().nullable(),
    fileName: z.string().nullable(),
    createdAt: z.string(),
    startedAt: z.string().nullable(),
    finishedAt: z.string().nullable(),
    expiresAt: z.string(),
});
export class JobDto extends createZodDto(jobDto) {}

export class JobListDto extends createZodDto(z.object({ items: z.array(jobDto) })) {}

export class DownloadDto extends createZodDto(
    z.object({ url: z.string(), fileName: z.string() }),
) {}
