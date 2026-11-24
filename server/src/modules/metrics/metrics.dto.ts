import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { DEFAULT_STALE_DAYS } from '../../shared/constants/metrics.constants';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected YYYY-MM-DD');

/** Filters shared by every metrics endpoint. All optional; defaults are the whole dataset up to "as of". */
export const metricsQuerySchema = z.object({
    from: date.optional().describe('Start of the period (default: first lead in the data)'),
    to: date.optional().describe('End of the period (default: asOf)'),
    asOf: date
        .optional()
        .describe('"Today" for stale and pipeline checks (default: latest activity in the data)'),
    branchId: z.string().min(1).optional(),
    repId: z.string().min(1).optional(),
    source: z.string().min(1).optional(),
    model: z.string().min(1).optional(),
    staleDays: z.coerce.number().int().min(1).max(90).default(DEFAULT_STALE_DAYS),
});
export class MetricsQueryDto extends createZodDto(metricsQuerySchema) {}
export type MetricsQuery = z.output<typeof metricsQuerySchema>;

const health = z.enum(['good', 'warn', 'bad', 'neutral']);
const nullableNumber = z.number().nullable();

const metric = z.object({
    value: nullableNumber,
    previous: nullableNumber,
    deltaPct: nullableNumber.describe('Percent change versus the previous period of equal length'),
    target: nullableNumber.describe('Target for the period, null when not comparable'),
    attainment: nullableNumber.describe('value / target (0.5 = 50%)'),
    status: health,
});

const range = z.object({ from: date, to: date });

const pipeline = z.object({
    openCount: z.number(),
    openValue: z.number(),
    staleCount: z.number(),
    staleValue: z.number(),
});

const branchRow = z.object({
    id: z.string(),
    name: z.string(),
    city: z.string(),
    leads: z.number(),
    units: z.number(),
    revenue: z.number(),
    targetRevenue: nullableNumber,
    attainment: nullableNumber,
    conversion: nullableNumber,
    avgDaysToDeliver: nullableNumber,
    status: health,
    ...pipeline.shape,
});

export class OverviewDto extends createZodDto(
    z.object({
        asOf: date,
        range,
        previousRange: range,
        staleDays: z.number(),
        kpis: z.object({
            revenue: metric,
            units: metric,
            leads: metric,
            conversion: metric,
            avgDaysToDeliver: metric,
        }),
        pipeline,
        trend: z.array(
            z.object({
                month: date,
                leads: z.number(),
                units: z.number(),
                revenue: z.number(),
                targetRevenue: nullableNumber,
            }),
        ),
        pacing: z
            .object({
                elapsedDays: z.number(),
                totalDays: z.number(),
                expectedShare: z.number(),
                actualShare: nullableNumber,
                targetRevenue: nullableNumber,
                projectedRevenue: z.number(),
                projectedAttainment: nullableNumber,
            })
            .nullable()
            .describe('Month-to-date against the whole month; null when the range spans months'),
        cumulative: z
            .array(
                z.object({
                    day: date,
                    revenue: nullableNumber.describe(
                        'Cumulative revenue, null after the as-of day',
                    ),
                    target: nullableNumber.describe(
                        'Cumulative target, spread evenly over the range',
                    ),
                }),
            )
            .describe('Running revenue against running target, day by day'),
        drivers: z
            .object({
                volume: z.number(),
                conversion: z.number(),
                dealValue: z.number(),
                total: z.number(),
            })
            .nullable()
            .describe('Why revenue moved versus the previous period, in rupees'),
        leaks: z
            .array(
                z.object({
                    key: z.enum(['uncontacted', 'goingCold', 'fixableLosses', 'conversionGap']),
                    count: z.number(),
                    value: z.number(),
                }),
            )
            .describe('Where money is leaking, in rupees'),
        branches: z.array(branchRow),
        headline: z.object({
            key: z.string(),
            params: z.record(z.string(), z.union([z.string(), z.number()])),
        }),
    }),
) {}

export class RepsDto extends createZodDto(
    z.object({
        range,
        asOf: date,
        groupConversion: nullableNumber,
        items: z.array(
            z.object({
                id: z.string(),
                name: z.string(),
                branchId: z.string(),
                branchName: z.string(),
                leads: z.number(),
                units: z.number(),
                revenue: z.number(),
                conversion: nullableNumber,
                avgDaysToDeliver: nullableNumber,
                ...pipeline.shape,
            }),
        ),
    }),
) {}

export class FunnelDto extends createZodDto(
    z.object({
        range,
        stages: z.array(
            z.object({
                status: z.string(),
                reached: z.number(),
                shareOfStart: nullableNumber,
                conversionFromPrevious: nullableNumber,
                dropped: z
                    .number()
                    .describe('Leads that reached the previous stage but not this one'),
            }),
        ),
        lost: z.object({
            total: z.number(),
            value: z.number(),
            fixable: z.object({ count: z.number(), value: z.number() }),
            byStage: z.array(z.object({ status: z.string(), count: z.number() })),
            byReason: z.array(
                z.object({
                    reason: z.string(),
                    count: z.number(),
                    value: z.number(),
                    fixable: z.boolean(),
                }),
            ),
            byStageReason: z.array(
                z.object({ status: z.string(), reason: z.string(), count: z.number() }),
            ),
        }),
    }),
) {}

export class MetaDto extends createZodDto(
    z.object({
        asOf: date.nullable(),
        minDate: date.nullable(),
        branches: z.array(z.object({ id: z.string(), name: z.string(), city: z.string() })),
        reps: z.array(z.object({ id: z.string(), name: z.string(), branchId: z.string() })),
        sources: z.array(z.string()),
        models: z.array(z.string()),
    }),
) {}

const dimension = z.enum(['branch', 'rep', 'source', 'model']);
const rankMetric = z.enum(['revenue', 'units', 'conversion', 'avgDays']);

export const rankQuerySchema = metricsQuerySchema.extend({
    dimension: dimension.default('branch'),
    metric: rankMetric.default('revenue'),
});
export class RankQueryDto extends createZodDto(rankQuerySchema) {}
export type RankQuery = z.output<typeof rankQuerySchema>;

export const compareQuerySchema = metricsQuerySchema
    .omit({ from: true, to: true })
    .extend({
        dimension: dimension.default('branch'),
        metric: rankMetric.default('revenue'),
        aFrom: date,
        aTo: date,
        bFrom: date,
        bTo: date,
    })
    .refine((q) => q.aFrom <= q.aTo && q.bFrom <= q.bTo, {
        message: 'a period must not end before it starts',
    });
export class CompareQueryDto extends createZodDto(compareQuerySchema) {}
export type CompareQuery = z.output<typeof compareQuerySchema>;

export class RankDto extends createZodDto(
    z.object({
        dimension,
        metric: rankMetric,
        range,
        groupValue: nullableNumber.describe('The same measure for everyone together'),
        rows: z
            .array(
                z.object({
                    key: z.string(),
                    label: z.string(),
                    value: nullableNumber,
                    leads: z.number(),
                    units: z.number(),
                    revenue: z.number(),
                    conversion: nullableNumber,
                    avgDaysToDeliver: nullableNumber,
                    eligible: z
                        .boolean()
                        .describe('False when there are too few leads to rank on this measure'),
                }),
            )
            .describe('Best first. Ineligible rows come last.'),
    }),
) {}

const periodValue = z.object({ a: nullableNumber, b: nullableNumber, deltaPct: nullableNumber });

export class CompareDto extends createZodDto(
    z.object({
        dimension,
        metric: rankMetric,
        a: range,
        b: range,
        totals: periodValue,
        rows: z.array(periodValue.extend({ key: z.string(), label: z.string() })),
    }),
) {}
