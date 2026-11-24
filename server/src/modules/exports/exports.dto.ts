import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { leadFilterSchema } from '../leads/leads.dto';

export const exportBody = z.object({
    format: z.enum(['xlsx', 'json']).default('xlsx'),
    filters: leadFilterSchema.default({}),
    ids: z
        .array(z.string().min(1))
        .max(5000)
        .optional()
        .describe(
            'Export only these leads (selected rows). Leave out to export everything the filters match.',
        ),
});
export class ExportBodyDto extends createZodDto(exportBody) {}
export type ExportParams = z.output<typeof exportBody>;

export class ExportStartedDto extends createZodDto(z.object({ jobId: z.uuid() })) {}
