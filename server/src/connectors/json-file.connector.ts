import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DataConnector, SourceRow } from './connector.interface';

/** server/db/seed/dealership_data.json: the dataset supplied with the assignment. */
export const SAMPLE_DATA_PATH = join(__dirname, '../../db/seed/dealership_data.json');

interface RawDataset {
    branches?: Array<{ id: string; name: string; city: string }>;
    sales_reps?: Array<{
        id: string;
        name: string;
        branch_id: string;
        role: string;
        joined?: string;
    }>;
    targets?: Array<{
        branch_id: string;
        month: string;
        target_units: number;
        target_revenue: number;
    }>;
    leads?: Array<{
        id: string;
        customer_name: string;
        phone?: string;
        source: string;
        model_interested: string;
        status: string;
        assigned_to: string;
        branch_id: string;
        created_at: string;
        last_activity_at: string;
        expected_close_date?: string;
        deal_value: number;
        lost_reason?: string;
        status_history: Array<{ status: string; timestamp: string; note?: string }>;
    }>;
    deliveries?: Array<{
        lead_id: string;
        order_date: string;
        delivery_date: string;
        days_to_deliver: number;
        delay_reason?: string | null;
    }>;
}

/** Reads a dealership JSON export and maps its field names to ours. */
export class JsonFileConnector implements DataConnector {
    readonly id = 'json-file';

    constructor(private readonly path: string = SAMPLE_DATA_PATH) {}

    async *read(): AsyncIterable<SourceRow> {
        const raw = JSON.parse(await readFile(this.path, 'utf8')) as RawDataset;

        for (const b of raw.branches ?? []) {
            yield {
                entity: 'branch',
                ref: b.id,
                data: { id: b.id, name: b.name, city: b.city, country: 'IN' },
            };
        }
        for (const r of raw.sales_reps ?? []) {
            yield {
                entity: 'rep',
                ref: r.id,
                data: {
                    id: r.id,
                    name: r.name,
                    branchId: r.branch_id,
                    role: r.role,
                    joined: r.joined,
                },
            };
        }
        for (const t of raw.targets ?? []) {
            yield {
                entity: 'target',
                ref: `${t.branch_id}/${t.month}`,
                data: {
                    branchId: t.branch_id,
                    month: t.month,
                    targetUnits: t.target_units,
                    targetRevenue: t.target_revenue,
                },
            };
        }
        for (const l of raw.leads ?? []) {
            yield {
                entity: 'lead',
                ref: l.id,
                data: {
                    id: l.id,
                    customerName: l.customer_name,
                    phone: l.phone,
                    source: l.source,
                    model: l.model_interested,
                    status: l.status,
                    repId: l.assigned_to,
                    branchId: l.branch_id,
                    createdAt: l.created_at,
                    lastActivityAt: l.last_activity_at,
                    expectedCloseDate: l.expected_close_date,
                    dealValue: l.deal_value,
                    lostReason: l.lost_reason,
                    history: (l.status_history ?? []).map((h) => ({
                        status: h.status,
                        timestamp: h.timestamp,
                        note: h.note,
                    })),
                },
            };
        }
        for (const d of raw.deliveries ?? []) {
            yield {
                entity: 'delivery',
                ref: d.lead_id,
                data: {
                    leadId: d.lead_id,
                    orderDate: d.order_date,
                    deliveryDate: d.delivery_date,
                    daysToDeliver: d.days_to_deliver,
                    delayReason: d.delay_reason,
                },
            };
        }
    }
}
