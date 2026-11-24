import { z } from 'zod';
import { LeadStatus, RepRole } from '../shared/enums/lead.enum';

/**
 * The shape every connector must produce. Ingest validates against these before anything is saved,
 * so a new source (Excel, CSV, ERP API) only has to map its own columns to these fields.
 */
const text = z.string().trim().min(1);
const optionalText = z
    .string()
    .trim()
    .nullish()
    .transform((v) => (v ? v : null));
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected YYYY-MM-DD');
const timestamp = z.iso.datetime({ offset: true });

export const branchRecord = z.object({
    id: text,
    name: text,
    city: text,
    country: z.string().trim().length(2).default('IN'),
});

export const repRecord = z.object({
    id: text,
    name: text,
    branchId: text,
    role: z.enum(RepRole),
    joined: date.nullish().transform((v) => v ?? null),
});

export const leadRecord = z.object({
    id: text,
    customerName: text,
    phone: optionalText,
    source: text,
    model: text,
    status: z.enum(LeadStatus),
    repId: text,
    branchId: text,
    createdAt: timestamp,
    lastActivityAt: timestamp,
    expectedCloseDate: date.nullish().transform((v) => v ?? null),
    dealValue: z.number().nonnegative(),
    lostReason: optionalText,
    history: z
        .array(z.object({ status: z.enum(LeadStatus), timestamp, note: optionalText }))
        .min(1, 'status history is empty'),
});

export const targetRecord = z.object({
    branchId: text,
    month: z.string().regex(/^\d{4}-\d{2}$/, 'expected YYYY-MM'),
    targetUnits: z.number().int().nonnegative(),
    targetRevenue: z.number().nonnegative(),
});

export const deliveryRecord = z.object({
    leadId: text,
    orderDate: date,
    deliveryDate: date,
    daysToDeliver: z.number().int().nonnegative(),
    delayReason: optionalText,
});

export const ENTITY_SCHEMAS = {
    branch: branchRecord,
    rep: repRecord,
    target: targetRecord,
    lead: leadRecord,
    delivery: deliveryRecord,
} as const;

export type EntityType = keyof typeof ENTITY_SCHEMAS;
/** Parents first: later entities reference earlier ones. */
export const ENTITY_ORDER: readonly EntityType[] = ['branch', 'rep', 'target', 'lead', 'delivery'];

export type BranchRecord = z.output<typeof branchRecord>;
export type RepRecord = z.output<typeof repRecord>;
export type LeadRecord = z.output<typeof leadRecord>;
export type TargetRecord = z.output<typeof targetRecord>;
export type DeliveryRecord = z.output<typeof deliveryRecord>;
