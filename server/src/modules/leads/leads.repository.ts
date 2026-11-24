import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../core/database/database.service';
import { LeadStatus } from '../../shared/enums/lead.enum';
import { LeadFilters, LEAD_SORTS } from './leads.dto';

export interface LeadListRow {
    id: string;
    customerName: string;
    phone: string | null;
    source: string;
    model: string;
    status: LeadStatus;
    repId: string;
    repName: string;
    branchId: string;
    branchName: string;
    createdAt: Date;
    lastActivityAt: Date;
    expectedCloseDate: string | null;
    dealValue: number;
    lostReason: string | null;
    deliveryDate: string | null;
}

const SORT_SQL: Record<(typeof LEAD_SORTS)[number], string> = {
    createdAt: 'l.created_at',
    lastActivityAt: 'l.last_activity_at',
    dealValue: 'l.deal_value',
    customerName: 'l.customer_name',
    status: 'l.status',
};

const SELECT = `SELECT l.id, l.customer_name AS "customerName", l.phone, l.source, l.model, l.status,
  l.rep_id AS "repId", r.name AS "repName", l.branch_id AS "branchId", b.name AS "branchName",
  l.created_at AS "createdAt", l.last_activity_at AS "lastActivityAt",
  l.expected_close_date AS "expectedCloseDate", l.deal_value AS "dealValue",
  l.lost_reason AS "lostReason", d.delivery_date AS "deliveryDate"
FROM leads l
JOIN reps r ON r.id = l.rep_id
JOIN branches b ON b.id = l.branch_id
LEFT JOIN deliveries d ON d.lead_id = l.id`;

/** Escapes % and _ so a search for "50%" does not match everything. */
const like = (q: string) => `%${q.replace(/[\\%_]/g, '\\$&')}%`;

@Injectable()
export class LeadsRepository {
    constructor(private readonly db: DatabaseService) {}

    private where(f: LeadFilters, ids?: string[]): { sql: string; params: unknown[] } {
        const params: unknown[] = [];
        const add = (value: unknown) => `$${params.push(value)}`;
        const clauses: string[] = [];
        if (ids?.length) clauses.push(`l.id = ANY(${add(ids)}::text[])`);
        if (f.q) {
            const p = add(like(f.q));
            clauses.push(
                `(l.customer_name ILIKE ${p} OR l.id ILIKE ${p} OR l.phone ILIKE ${p} OR l.model ILIKE ${p})`,
            );
        }
        if (f.branchId) clauses.push(`l.branch_id = ${add(f.branchId)}`);
        if (f.repId) clauses.push(`l.rep_id = ${add(f.repId)}`);
        if (f.source) clauses.push(`l.source = ${add(f.source)}`);
        if (f.model) clauses.push(`l.model = ${add(f.model)}`);
        if (f.status) {
            const valid = f.status
                .split(',')
                .filter((s) => Object.values<string>(LeadStatus).includes(s));
            clauses.push(`l.status = ANY(${add(valid)}::text[])`);
        }
        if (f.from) clauses.push(`l.created_at >= ${add(f.from)}::date`);
        if (f.to) clauses.push(`l.created_at < ${add(f.to)}::date + 1`);
        return { sql: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', params };
    }

    async list(
        f: LeadFilters,
        sort: (typeof LEAD_SORTS)[number],
        dir: 'asc' | 'desc',
        offset: number,
        limit: number,
        ids?: string[],
    ): Promise<{ items: LeadListRow[]; total: number }> {
        const { sql, params } = this.where(f, ids);
        const order = `ORDER BY ${SORT_SQL[sort]} ${dir === 'asc' ? 'ASC' : 'DESC'}, l.id`;
        const [items, count] = await Promise.all([
            this.db.query<LeadListRow>(
                `${SELECT} ${sql} ${order} OFFSET $${params.length + 1} LIMIT $${params.length + 2}`,
                [...params, offset, limit],
            ),
            this.db.query<{ n: number }>(`SELECT count(*) AS n FROM leads l ${sql}`, params),
        ]);
        return { items, total: count[0].n };
    }

    /** Every matching lead, newest first, a page at a time (exports). ponytail: offset paging, keyset if tables grow huge. */
    async *pages(
        f: LeadFilters,
        ids: string[] | undefined,
        size = 1000,
    ): AsyncGenerator<LeadListRow[]> {
        const { sql, params } = this.where(f, ids);
        for (let offset = 0; ; offset += size) {
            const rows = await this.db.query<LeadListRow>(
                `${SELECT} ${sql} ORDER BY l.created_at DESC, l.id OFFSET $${params.length + 1} LIMIT $${params.length + 2}`,
                [...params, offset, size],
            );
            if (rows.length) yield rows;
            if (rows.length < size) return;
        }
    }

    async count(f: LeadFilters, ids?: string[]): Promise<number> {
        const { sql, params } = this.where(f, ids);
        return (
            await this.db.query<{ n: number }>(`SELECT count(*) AS n FROM leads l ${sql}`, params)
        )[0].n;
    }
}

export const toLeadDto = (r: LeadListRow) => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
    lastActivityAt: r.lastActivityAt.toISOString(),
});
