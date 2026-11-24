import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { LeadStatus } from '../../shared/enums/lead.enum';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected YYYY-MM-DD');

/** Which leads. Used by the explorer table and by exports, so "export what I see" always matches. */
export const leadFilterSchema = z.object({
    q: z.string().trim().min(1).max(100).optional().describe('Search id, customer, phone or model'),
    branchId: z.string().min(1).optional(),
    repId: z.string().min(1).optional(),
    source: z.string().min(1).optional(),
    model: z.string().min(1).optional(),
    status: z.string().min(1).optional().describe('Comma-separated statuses'),
    from: date.optional().describe('Created on or after'),
    to: date.optional().describe('Created on or before'),
});
export type LeadFilters = z.output<typeof leadFilterSchema>;

export const LEAD_SORTS = [
    'createdAt',
    'lastActivityAt',
    'dealValue',
    'customerName',
    'status',
] as const;

export const leadQuerySchema = leadFilterSchema.extend({
    sort: z.enum(LEAD_SORTS).default('createdAt'),
    dir: z.enum(['asc', 'desc']).default('desc'),
    offset: z.coerce.number().int().min(0).default(0),
    limit: z.coerce.number().int().min(1).max(100).default(50),
});
export class LeadQueryDto extends createZodDto(leadQuerySchema) {}
export type LeadQuery = z.output<typeof leadQuerySchema>;

export const leadRow = z.object({
    id: z.string(),
    customerName: z.string(),
    phone: z.string().nullable(),
    source: z.string(),
    model: z.string(),
    status: z.enum(LeadStatus),
    repId: z.string(),
    repName: z.string(),
    branchId: z.string(),
    branchName: z.string(),
    createdAt: z.string(),
    lastActivityAt: z.string(),
    expectedCloseDate: z.string().nullable(),
    dealValue: z.number(),
    lostReason: z.string().nullable(),
    deliveryDate: z.string().nullable(),
});

export class LeadListDto extends createZodDto(
    z.object({
        items: z.array(leadRow),
        total: z.number().describe('Leads matching the filters, across all pages'),
        offset: z.number(),
        limit: z.number(),
    }),
) {}
