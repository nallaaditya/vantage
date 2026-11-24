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
        summary: z.object({
            valueAtStake: z.number(),
            recoverable: z.number(),
            bySeverity: z.object({ high: z.number(), medium: z.number(), low: z.number() }),
        }),
        items: z.array(
            z.object({
                id: z.string(),
                type: z.enum(InsightType),
                severity: z.enum(Severity),
                count: z.number().describe('How many leads, deals or deliveries are involved'),
                valueAtStake: z.number().describe('Rupees at risk, or recoverable if acted on'),
                branchId: z.string().nullable(),
                repId: z.string().nullable(),
                recoverable: z
                    .number()
                    .describe(
                        'Rupees realistically won back by acting: valueAtStake x recovery rate',
                    ),
                owner: z
                    .object({
                        kind: z.enum(['rep', 'branch', 'team']),
                        name: z.string().nullable(),
                    })
                    .describe('Who should act: the rep, the branch manager, or the whole team'),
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
/** An alert before its owner and recoverable amount are worked out. */
export type RawInsight = Omit<InsightItem, 'recoverable' | 'owner'>;

export const PATTERN_TYPES = ['loss_concentration', 'weak_source', 'slow_model'] as const;
export type PatternType = (typeof PATTERN_TYPES)[number];

export class PatternsDto extends createZodDto(
    z.object({
        asOf: date,
        range: z.object({ from: date, to: date }),
        notes: z.object({
            months: z.number().describe('Whole months of history in the data'),
            seasonalityReliable: z
                .boolean()
                .describe('Seasonal patterns need a year or more of history'),
        }),
        items: z.array(
            z.object({
                id: z.string(),
                type: z.enum(PATTERN_TYPES),
                confidence: z
                    .enum(['high', 'medium', 'low'])
                    .describe('From how many past deals the pattern rests on'),
                evidenceCount: z
                    .number()
                    .describe('Past leads or deliveries the pattern is seen in'),
                valueAtStake: z.number(),
                recoverable: z.number(),
                owner: z.object({
                    kind: z.enum(['branch', 'team']),
                    name: z.string().nullable(),
                }),
                steps: z
                    .array(z.string())
                    .describe('Ranked mitigation steps, as keys of patterns.steps.<key>'),
                params: z.record(z.string(), z.union([z.string(), z.number()])),
            }),
        ),
    }),
) {}
