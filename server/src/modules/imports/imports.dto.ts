import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { LEAD_FIELDS, STATUS_VALUES } from './import-fields';

const mapping = z.record(
    z.string(),
    z.object({
        columns: z.array(z.string()),
        /** Put between the columns when several feed one field */
        separator: z.string().max(10).default(' '),
    }),
);

export class FieldListDto extends createZodDto(
    z.object({
        entity: z.literal('lead'),
        fields: z.array(
            z.object({
                key: z.string(),
                type: z.enum(['text', 'status', 'datetime', 'date', 'money']),
                required: z.boolean(),
                concat: z.boolean(),
            }),
        ),
        statuses: z.array(z.string()),
    }),
) {}

export const fieldList = () => ({
    entity: 'lead' as const,
    fields: LEAD_FIELDS.map(({ key, type, required, concat }) => ({ key, type, required, concat })),
    statuses: [...STATUS_VALUES],
});

export class InspectBodyDto extends createZodDto(z.object({ uploadId: z.uuid() })) {}

export class InspectDto extends createZodDto(
    z.object({
        fileName: z.string(),
        sheets: z.array(
            z.object({
                name: z.string(),
                headers: z.array(z.string()),
                /** First rows of the sheet, as text, for the mapping screen */
                sample: z.array(z.array(z.string())),
                suggested: mapping,
            }),
        ),
    }),
) {}

export const importBody = z.object({
    uploadId: z.uuid(),
    sheet: z.string().min(1),
    mapping,
});
export class ImportBodyDto extends createZodDto(importBody) {}

export class PreviewDto extends createZodDto(
    z.object({
        scanned: z.number(),
        ok: z.number(),
        rejected: z.number(),
        rows: z.array(
            z.object({
                row: z.number(),
                errors: z.array(z.string()),
                source: z.array(z.string()),
                lead: z
                    .object({
                        id: z.string(),
                        customerName: z.string(),
                        status: z.string(),
                        branchId: z.string(),
                        createdAt: z.string(),
                        dealValue: z.number(),
                    })
                    .nullable(),
            }),
        ),
    }),
) {}

export class StartedDto extends createZodDto(z.object({ jobId: z.uuid() })) {}
