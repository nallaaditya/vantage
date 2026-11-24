import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const rowError = z.object({ entity: z.string(), ref: z.string(), message: z.string() });
const entityCounts = z.object({ ok: z.number(), rejected: z.number() });

export const ingestSummarySchema = z.object({
    batchId: z.string(),
    source: z.string(),
    status: z.enum(['succeeded', 'failed']),
    rowsOk: z.number(),
    rowsRejected: z.number(),
    perEntity: z.record(z.string(), entityCounts),
    errors: z.array(rowError),
});
export class IngestSummaryDto extends createZodDto(ingestSummarySchema) {}

const batch = z.object({
    id: z.string(),
    source: z.string(),
    filename: z.string().nullable(),
    status: z.string(),
    rowsOk: z.number(),
    rowsRejected: z.number(),
    errors: z.array(rowError),
    createdAt: z.string(),
    finishedAt: z.string().nullable(),
});
export class BatchListDto extends createZodDto(z.object({ items: z.array(batch) })) {}

export class WorkspaceStatusDto extends createZodDto(
    z.object({
        hasData: z.boolean(),
        counts: z.object({
            branches: z.number(),
            reps: z.number(),
            leads: z.number(),
            targets: z.number(),
            deliveries: z.number(),
        }),
        dataAsOf: z.string().nullable().describe('Latest activity date in the data (YYYY-MM-DD)'),
        lastImport: batch.nullable(),
    }),
) {}

export class ConnectorListDto extends createZodDto(
    z.object({
        items: z.array(z.object({ id: z.string(), labelKey: z.string(), available: z.boolean() })),
    }),
) {}
