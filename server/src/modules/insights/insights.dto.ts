import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { InsightType, Severity } from '../../shared/enums/insight.enum';
import { metricsQuerySchema } from '../metrics/metrics.dto';

export const insightsQuerySchema = metricsQuerySchema.extend({
    limit: z.coerce.number().int().min(1).max(50).default(12),
});
export class InsightsQueryDto extends createZodDto(insightsQuerySchema) {}

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export class InsightsDto extends createZodDto(
    z.object({
        asOf: date,
        range: z.object({ from: date, to: date }),
        items: z.array(
            z.object({
                id: z.string(),
                type: z.enum(InsightType),
                severity: z.enum(Severity),
                count: z.number().describe('How many leads, deals or deliveries are involved'),
                valueAtStake: z.number().describe('Rupees at risk, or recoverable if acted on'),
                branchId: z.string().nullable(),
                repId: z.string().nullable(),
                leadIds: z.array(z.string()).describe('Up to five example leads, largest first'),
                params: z
                    .record(z.string(), z.union([z.string(), z.number()]))
                    .describe(
                        'Values for the translated sentence insights.<type>.title/summary/action',
                    ),
            }),
        ),
    }),
) {}
export type InsightItem = z.output<typeof InsightsDto.schema>['items'][number];
