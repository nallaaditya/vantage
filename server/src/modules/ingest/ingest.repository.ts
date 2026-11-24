import { Injectable } from '@nestjs/common';
import { Queryable } from '../../core/database/database.service';
import { DatabaseService } from '../../core/database/database.service';
import {
    BranchRecord,
    DeliveryRecord,
    EntityType,
    LeadRecord,
    RepRecord,
    TargetRecord,
} from '../../connectors/record-schemas';

export interface BatchRow {
    id: string;
    source: string;
    filename: string | null;
    status: string;
    rowsOk: number;
    rowsRejected: number;
    errors: Array<{ entity: string; ref: string; message: string }>;
    createdAt: Date;
    finishedAt: Date | null;
}

type RowOf = {
    branch: BranchRecord;
    rep: RepRecord;
    target: TargetRecord;
    lead: LeadRecord;
    delivery: DeliveryRecord;
};

/** All SQL for loading data. Every write is an upsert, so re-importing a file never duplicates rows. */
@Injectable()
export class IngestRepository {
    constructor(private readonly db: DatabaseService) {}

    async write<E extends EntityType>(
        q: Queryable,
        entity: E,
        rows: RowOf[E][],
        batchId: string,
    ): Promise<void> {
        const json = JSON.stringify(rows);
        switch (entity) {
            case 'branch':
                await q.query(
                    `INSERT INTO branches (id, name, city, country)
           SELECT id, name, city, country
           FROM jsonb_to_recordset($1::jsonb) AS x(id text, name text, city text, country text)
           ON CONFLICT (id) DO UPDATE
             SET name = EXCLUDED.name, city = EXCLUDED.city, country = EXCLUDED.country`,
                    [json],
                );
                return;
            case 'rep':
                await q.query(
                    `INSERT INTO reps (id, name, branch_id, role, joined)
           SELECT id, name, "branchId", role, joined
           FROM jsonb_to_recordset($1::jsonb)
             AS x(id text, name text, "branchId" text, role text, joined date)
           ON CONFLICT (id) DO UPDATE
             SET name = EXCLUDED.name, branch_id = EXCLUDED.branch_id,
                 role = EXCLUDED.role, joined = EXCLUDED.joined`,
                    [json],
                );
                return;
            case 'target':
                await q.query(
                    `INSERT INTO targets (branch_id, month, target_units, target_revenue)
           SELECT "branchId", (month || '-01')::date, "targetUnits", "targetRevenue"
           FROM jsonb_to_recordset($1::jsonb)
             AS x("branchId" text, month text, "targetUnits" int, "targetRevenue" numeric)
           ON CONFLICT (branch_id, month) DO UPDATE
             SET target_units = EXCLUDED.target_units, target_revenue = EXCLUDED.target_revenue`,
                    [json],
                );
                return;
            case 'lead':
                await this.writeLeads(q, rows as LeadRecord[], batchId);
                return;
            case 'delivery':
                await q.query(
                    `INSERT INTO deliveries (lead_id, order_date, delivery_date, days_to_deliver, delay_reason)
           SELECT "leadId", "orderDate", "deliveryDate", "daysToDeliver", "delayReason"
           FROM jsonb_to_recordset($1::jsonb)
             AS x("leadId" text, "orderDate" date, "deliveryDate" date,
                  "daysToDeliver" int, "delayReason" text)
           ON CONFLICT (lead_id) DO UPDATE
             SET order_date = EXCLUDED.order_date, delivery_date = EXCLUDED.delivery_date,
                 days_to_deliver = EXCLUDED.days_to_deliver, delay_reason = EXCLUDED.delay_reason`,
                    [json],
                );
                return;
        }
    }

    private async writeLeads(q: Queryable, rows: LeadRecord[], batchId: string): Promise<void> {
        await q.query(
            `INSERT INTO leads (id, customer_name, phone, source, model, status, rep_id, branch_id,
                          created_at, last_activity_at, expected_close_date, deal_value,
                          lost_reason, batch_id)
       SELECT id, "customerName", phone, source, model, status, "repId", "branchId",
              "createdAt", "lastActivityAt", "expectedCloseDate", "dealValue", "lostReason", $2::uuid
       FROM jsonb_to_recordset($1::jsonb)
         AS x(id text, "customerName" text, phone text, source text, model text, status text,
              "repId" text, "branchId" text, "createdAt" timestamptz, "lastActivityAt" timestamptz,
              "expectedCloseDate" date, "dealValue" numeric, "lostReason" text)
       ON CONFLICT (id) DO UPDATE SET
         customer_name = EXCLUDED.customer_name, phone = EXCLUDED.phone, source = EXCLUDED.source,
         model = EXCLUDED.model, status = EXCLUDED.status, rep_id = EXCLUDED.rep_id,
         branch_id = EXCLUDED.branch_id, created_at = EXCLUDED.created_at,
         last_activity_at = EXCLUDED.last_activity_at,
         expected_close_date = EXCLUDED.expected_close_date, deal_value = EXCLUDED.deal_value,
         lost_reason = EXCLUDED.lost_reason, batch_id = EXCLUDED.batch_id`,
            [JSON.stringify(rows), batchId],
        );

        const events = rows.flatMap((l) =>
            l.history.map((h) => ({
                leadId: l.id,
                status: h.status,
                ts: h.timestamp,
                note: h.note,
            })),
        );
        await q.query('DELETE FROM lead_events WHERE lead_id = ANY($1::text[])', [
            rows.map((l) => l.id),
        ]);
        await q.query(
            `INSERT INTO lead_events (lead_id, status, ts, note)
       SELECT "leadId", status, ts, note
       FROM jsonb_to_recordset($1::jsonb)
         AS x("leadId" text, status text, ts timestamptz, note text)
       ON CONFLICT (lead_id, status, ts) DO NOTHING`,
            [JSON.stringify(events)],
        );
    }

    async createBatch(source: string, filename: string | null): Promise<string> {
        const rows = await this.db.query<{ id: string }>(
            `INSERT INTO import_batches (source, filename, status) VALUES ($1, $2, 'running')
       RETURNING id`,
            [source, filename],
        );
        return rows[0].id;
    }

    async finishBatch(
        id: string,
        status: 'succeeded' | 'failed',
        rowsOk: number,
        rowsRejected: number,
        errors: unknown[],
    ): Promise<void> {
        await this.db.query(
            `UPDATE import_batches
       SET status = $2, rows_ok = $3, rows_rejected = $4, errors = $5::jsonb, finished_at = now()
       WHERE id = $1`,
            [id, status, rowsOk, rowsRejected, JSON.stringify(errors)],
        );
    }

    listBatches(limit = 20): Promise<BatchRow[]> {
        return this.db.query<BatchRow>(
            `SELECT id, source, filename, status, rows_ok AS "rowsOk", rows_rejected AS "rowsRejected",
              errors, created_at AS "createdAt", finished_at AS "finishedAt"
       FROM import_batches ORDER BY created_at DESC LIMIT $1`,
            [limit],
        );
    }

    async counts(): Promise<{
        branches: number;
        reps: number;
        leads: number;
        targets: number;
        deliveries: number;
        dataAsOf: string | null;
    }> {
        const rows = await this.db.query<{
            branches: number;
            reps: number;
            leads: number;
            targets: number;
            deliveries: number;
            dataAsOf: string | null;
        }>(
            `SELECT (SELECT count(*) FROM branches) AS branches,
              (SELECT count(*) FROM reps) AS reps,
              (SELECT count(*) FROM leads) AS leads,
              (SELECT count(*) FROM targets) AS targets,
              (SELECT count(*) FROM deliveries) AS deliveries,
              (SELECT max(last_activity_at)::date::text FROM leads) AS "dataAsOf"`,
        );
        return rows[0];
    }

    async reset(): Promise<void> {
        await this.db.query(
            `TRUNCATE lead_events, deliveries, leads, targets, reps, branches, import_batches
       RESTART IDENTITY CASCADE`,
        );
    }
}
