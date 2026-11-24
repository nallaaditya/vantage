import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { LeadStatus } from '../../shared/enums/lead.enum';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const CHARTS = ['bar', 'line', 'pie', 'scatter', 'table'] as const;
export const DIMENSION_IDS = [
    'branch',
    'rep',
    'source',
    'model',
    'status',
    'lostReason',
    'createdMonth',
    'deliveredMonth',
] as const;
export const FIELD_IDS = ['leads', 'dealValue', 'daysToDeliver', 'conversion'] as const;
export const AGGREGATES = ['count', 'sum', 'avg', 'min', 'max', 'rate'] as const;

/** A report is a description, not a query. Anything outside these lists is refused. */
export const reportConfigSchema = z
    .object({
        chart: z.enum(CHARTS),
        dimension: z.enum(DIMENSION_IDS).describe('What to group by (the X axis)'),
        measures: z
            .array(z.object({ field: z.enum(FIELD_IDS), aggregate: z.enum(AGGREGATES) }))
            .min(1)
            .max(3)
            .describe(
                'What to calculate for each group (the Y axis; a scatter uses the first two)',
            ),
        filters: z
            .object({
                from: date.optional(),
                to: date.optional(),
                branchId: z.string().min(1).max(64).optional(),
                repId: z.string().min(1).max(64).optional(),
                source: z.string().min(1).max(64).optional(),
                model: z.string().min(1).max(64).optional(),
                statuses: z.array(z.enum(LeadStatus)).max(7).optional(),
            })
            .default({}),
        sort: z
            .object({ by: z.enum(['label', 'value']), dir: z.enum(['asc', 'desc']) })
            .default({ by: 'value', dir: 'desc' }),
        limit: z.number().int().min(1).max(100).default(20),
    })
    .refine((c) => c.chart !== 'scatter' || c.measures.length >= 2, {
        message: 'a scatter chart needs two measures',
        path: ['measures'],
    });
export type ReportConfig = z.output<typeof reportConfigSchema>;

export class ReportConfigDto extends createZodDto(reportConfigSchema) {}

export const reportResultSchema = z.object({
    labels: z.array(z.string()),
    series: z.array(z.array(z.number().nullable())).describe('One list of values per measure'),
    correlation: z
        .number()
        .nullable()
        .describe('Pearson r between the first two measures, when there are two and enough groups'),
});
export class ReportResultDto extends createZodDto(reportResultSchema) {}

const reportBody = z.object({
    name: z.string().trim().min(1).max(80),
    description: z.string().trim().max(300).nullable().default(null),
    config: reportConfigSchema,
    showOnDashboard: z.boolean().default(false),
});
export class ReportBodyDto extends createZodDto(reportBody) {}

const reportSchema = reportBody.extend({
    id: z.uuid(),
    createdAt: z.string(),
    updatedAt: z.string(),
});
export class ReportDto extends createZodDto(reportSchema) {}
export class ReportListDto extends createZodDto(z.object({ items: z.array(reportSchema) })) {}

export class CatalogDto extends createZodDto(
    z.object({
        charts: z.array(z.enum(CHARTS)),
        dimensions: z.array(z.enum(DIMENSION_IDS)),
        fields: z.array(
            z.object({
                id: z.enum(FIELD_IDS),
                aggregates: z.array(z.enum(AGGREGATES)),
            }),
        ),
    }),
) {}
