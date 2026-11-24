import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../core/database/database.service';
import { DateRange } from '../../shared/dates';

export interface LeadFilters {
    branchId?: string;
    repId?: string;
    source?: string;
    model?: string;
}

export interface Totals {
    leads: number;
    cohortDelivered: number;
    units: number;
    revenue: number;
    avgDays: number | null;
}

export interface Pipeline {
    openCount: number;
    openValue: number;
    staleCount: number;
    staleValue: number;
}

export interface BranchRow extends Totals, Pipeline {
    id: string;
    name: string;
    city: string;
}

export interface RepRow extends Totals, Pipeline {
    id: string;
    name: string;
    role: string;
    branchId: string;
    branchName: string;
}

export type Dimension = 'branch' | 'rep' | 'source' | 'model';

export interface GroupRow {
    key: string;
    label: string;
    leads: number;
    cohortDelivered: number;
    units: number;
    revenue: number;
    avgDays: number | null;
}

/** What each dimension groups by. Fixed text only: nothing from the request is ever put in the SQL. */
const DIMENSIONS: Record<Dimension, { key: string; label: string; join: string }> = {
    branch: { key: 'g.id', label: 'g.name', join: 'JOIN branches g ON g.id = l.branch_id' },
    rep: {
        key: 'g.id',
        label: 'g.name',
        join: "JOIN reps g ON g.id = l.rep_id AND g.role = 'sales_officer'",
    },
    source: { key: 'l.source', label: 'l.source', join: '' },
    model: { key: 'l.model', label: 'l.model', join: '' },
};

export interface MonthRow {
    month: string;
    leads: number;
    units: number;
    revenue: number;
}

export interface TargetRow {
    branchId: string;
    month: string;
    units: number;
    revenue: number;
}

export interface LostRow {
    stage: string;
    reason: string | null;
    n: number;
    value: number;
}

/** Calendar date a lead was created on, in UTC (so results do not depend on the server time zone). */
export const CREATED = `(l.created_at AT TIME ZONE 'UTC')::date`;
export const ACTIVITY = `(l.last_activity_at AT TIME ZONE 'UTC')::date`;
export const OPEN = `l.status NOT IN ('lost', 'delivered')`;

/** Builds " AND l.col = $n" fragments for the optional filters, appending values to params. */
export function leadConditions(f: LeadFilters, params: unknown[]): string {
    const parts: string[] = [];
    const add = (col: string, value?: string) => {
        if (!value) return;
        params.push(value);
        parts.push(`l.${col} = $${params.length}`);
    };
    add('branch_id', f.branchId);
    add('rep_id', f.repId);
    add('source', f.source);
    add('model', f.model);
    return parts.length ? ` AND ${parts.join(' AND ')}` : '';
}

/** All metric SQL. Counts and sums come back as numbers (see type parsers in DatabaseService). */
@Injectable()
export class MetricsRepository {
    constructor(private readonly db: DatabaseService) {}

    async bounds(): Promise<{ minDate: string | null; asOf: string | null }> {
        const rows = await this.db.query<{ minDate: string | null; asOf: string | null }>(
            `SELECT min((created_at AT TIME ZONE 'UTC')::date)::text AS "minDate",
              max((last_activity_at AT TIME ZONE 'UTC')::date)::text AS "asOf"
       FROM leads`,
        );
        return rows[0];
    }

    async totals(r: DateRange, f: LeadFilters): Promise<Totals> {
        const params: unknown[] = [r.from, r.to];
        const cond = leadConditions(f, params);
        const rows = await this.db.query<Totals>(
            `SELECT
         (SELECT count(*) FROM leads l
           WHERE ${CREATED} BETWEEN $1 AND $2${cond}) AS leads,
         (SELECT count(*) FROM leads l
           WHERE ${CREATED} BETWEEN $1 AND $2 AND l.status = 'delivered'${cond}) AS "cohortDelivered",
         (SELECT count(*) FROM deliveries d JOIN leads l ON l.id = d.lead_id
           WHERE d.delivery_date BETWEEN $1 AND $2${cond}) AS units,
         (SELECT COALESCE(sum(l.deal_value), 0) FROM deliveries d JOIN leads l ON l.id = d.lead_id
           WHERE d.delivery_date BETWEEN $1 AND $2${cond}) AS revenue,
         (SELECT avg(d.days_to_deliver) FROM deliveries d JOIN leads l ON l.id = d.lead_id
           WHERE d.delivery_date BETWEEN $1 AND $2${cond}) AS "avgDays"`,
            params,
        );
        return rows[0];
    }

    /** Open leads right now, and how many have gone quiet. Uses current status, not a past snapshot. */
    async pipeline(asOf: string, staleDays: number, f: LeadFilters): Promise<Pipeline> {
        const params: unknown[] = [asOf, staleDays];
        const cond = leadConditions(f, params);
        const rows = await this.db.query<Pipeline>(
            `SELECT count(*) AS "openCount",
              COALESCE(sum(l.deal_value), 0) AS "openValue",
              count(*) FILTER (WHERE $1::date - ${ACTIVITY} >= $2) AS "staleCount",
              COALESCE(sum(l.deal_value) FILTER (WHERE $1::date - ${ACTIVITY} >= $2), 0) AS "staleValue"
       FROM leads l WHERE ${OPEN}${cond}`,
            params,
        );
        return rows[0];
    }

    /** The same measures for every branch, rep, source or model over one period. */
    async byDimension(r: DateRange, dim: Dimension, f: LeadFilters): Promise<GroupRow[]> {
        const d = DIMENSIONS[dim];
        const params: unknown[] = [r.from, r.to];
        const cond = leadConditions(f, params);
        return this.db.query<GroupRow>(
            `SELECT COALESCE(c.k, v.k) AS key, COALESCE(c.lab, v.lab) AS label,
              COALESCE(c.leads, 0) AS leads, COALESCE(c.delivered, 0) AS "cohortDelivered",
              COALESCE(v.units, 0) AS units, COALESCE(v.revenue, 0) AS revenue, v.avg_days AS "avgDays"
       FROM (
         SELECT ${d.key} AS k, ${d.label} AS lab, count(*) AS leads,
                count(*) FILTER (WHERE l.status = 'delivered') AS delivered
         FROM leads l ${d.join} WHERE ${CREATED} BETWEEN $1 AND $2${cond} GROUP BY 1, 2
       ) c
       FULL JOIN (
         SELECT ${d.key} AS k, ${d.label} AS lab, count(*) AS units,
                COALESCE(sum(l.deal_value), 0) AS revenue, avg(dl.days_to_deliver) AS avg_days
         FROM deliveries dl JOIN leads l ON l.id = dl.lead_id ${d.join}
         WHERE dl.delivery_date BETWEEN $1 AND $2${cond} GROUP BY 1, 2
       ) v ON v.k = c.k
       WHERE COALESCE(c.k, v.k) IS NOT NULL`,
            params,
        );
    }

    /** Revenue delivered on each day inside the range (days with no delivery are absent). */
    async byDay(r: DateRange, f: LeadFilters): Promise<Array<{ day: string; revenue: number }>> {
        const params: unknown[] = [r.from, r.to];
        const cond = leadConditions(f, params);
        return this.db.query<{ day: string; revenue: number }>(
            `SELECT to_char(d.delivery_date, 'YYYY-MM-DD') AS day, COALESCE(sum(l.deal_value), 0) AS revenue
       FROM deliveries d JOIN leads l ON l.id = d.lead_id
       WHERE d.delivery_date BETWEEN $1 AND $2${cond}
       GROUP BY 1 ORDER BY 1`,
            params,
        );
    }

    /** Open leads nobody has moved past the first stage: they were never worked. */
    async uncontacted(f: LeadFilters): Promise<{ count: number; value: number }> {
        const params: unknown[] = [];
        const cond = leadConditions(f, params);
        const rows = await this.db.query<{ count: number; value: number }>(
            `SELECT count(*) AS count, COALESCE(sum(l.deal_value), 0) AS value
       FROM leads l WHERE l.status = 'new'${cond}`,
            params,
        );
        return rows[0];
    }

    async byBranch(
        r: DateRange,
        asOf: string,
        staleDays: number,
        f: LeadFilters,
    ): Promise<BranchRow[]> {
        const params: unknown[] = [r.from, r.to, asOf, staleDays];
        const cond = leadConditions(f, params);
        let branchFilter = '';
        if (f.branchId) {
            params.push(f.branchId);
            branchFilter = `WHERE b.id = $${params.length}`;
        }
        return this.db.query<BranchRow>(
            `SELECT b.id, b.name, b.city,
              COALESCE(c.leads, 0) AS leads, COALESCE(c.delivered, 0) AS "cohortDelivered",
              COALESCE(dv.units, 0) AS units, COALESCE(dv.revenue, 0) AS revenue, dv.avg_days AS "avgDays",
              COALESCE(p.open_n, 0) AS "openCount", COALESCE(p.open_value, 0) AS "openValue",
              COALESCE(p.stale_n, 0) AS "staleCount", COALESCE(p.stale_value, 0) AS "staleValue"
       FROM branches b
       LEFT JOIN (
         SELECT l.branch_id, count(*) AS leads, count(*) FILTER (WHERE l.status = 'delivered') AS delivered
         FROM leads l WHERE ${CREATED} BETWEEN $1 AND $2${cond} GROUP BY 1
       ) c ON c.branch_id = b.id
       LEFT JOIN (
         SELECT l.branch_id, count(*) AS units, sum(l.deal_value) AS revenue, avg(d.days_to_deliver) AS avg_days
         FROM deliveries d JOIN leads l ON l.id = d.lead_id
         WHERE d.delivery_date BETWEEN $1 AND $2${cond} GROUP BY 1
       ) dv ON dv.branch_id = b.id
       LEFT JOIN (
         SELECT l.branch_id, count(*) AS open_n, sum(l.deal_value) AS open_value,
                count(*) FILTER (WHERE $3::date - ${ACTIVITY} >= $4) AS stale_n,
                COALESCE(sum(l.deal_value) FILTER (WHERE $3::date - ${ACTIVITY} >= $4), 0) AS stale_value
         FROM leads l WHERE ${OPEN}${cond} GROUP BY 1
       ) p ON p.branch_id = b.id
       ${branchFilter}
       ORDER BY b.id`,
            params,
        );
    }

    async byRep(r: DateRange, asOf: string, staleDays: number, f: LeadFilters): Promise<RepRow[]> {
        const params: unknown[] = [r.from, r.to, asOf, staleDays];
        const cond = leadConditions(f, params);
        let repFilter = `WHERE rp.role = 'sales_officer'`;
        if (f.branchId) {
            params.push(f.branchId);
            repFilter += ` AND rp.branch_id = $${params.length}`;
        }
        if (f.repId) {
            params.push(f.repId);
            repFilter += ` AND rp.id = $${params.length}`;
        }
        return this.db.query<RepRow>(
            `SELECT rp.id, rp.name, rp.role, rp.branch_id AS "branchId", b.name AS "branchName",
              COALESCE(c.leads, 0) AS leads, COALESCE(c.delivered, 0) AS "cohortDelivered",
              COALESCE(dv.units, 0) AS units, COALESCE(dv.revenue, 0) AS revenue, dv.avg_days AS "avgDays",
              COALESCE(p.open_n, 0) AS "openCount", COALESCE(p.open_value, 0) AS "openValue",
              COALESCE(p.stale_n, 0) AS "staleCount", COALESCE(p.stale_value, 0) AS "staleValue"
       FROM reps rp
       JOIN branches b ON b.id = rp.branch_id
       LEFT JOIN (
         SELECT l.rep_id, count(*) AS leads, count(*) FILTER (WHERE l.status = 'delivered') AS delivered
         FROM leads l WHERE ${CREATED} BETWEEN $1 AND $2${cond} GROUP BY 1
       ) c ON c.rep_id = rp.id
       LEFT JOIN (
         SELECT l.rep_id, count(*) AS units, sum(l.deal_value) AS revenue, avg(d.days_to_deliver) AS avg_days
         FROM deliveries d JOIN leads l ON l.id = d.lead_id
         WHERE d.delivery_date BETWEEN $1 AND $2${cond} GROUP BY 1
       ) dv ON dv.rep_id = rp.id
       LEFT JOIN (
         SELECT l.rep_id, count(*) AS open_n, sum(l.deal_value) AS open_value,
                count(*) FILTER (WHERE $3::date - ${ACTIVITY} >= $4) AS stale_n,
                COALESCE(sum(l.deal_value) FILTER (WHERE $3::date - ${ACTIVITY} >= $4), 0) AS stale_value
         FROM leads l WHERE ${OPEN}${cond} GROUP BY 1
       ) p ON p.rep_id = rp.id
       ${repFilter}
       ORDER BY COALESCE(dv.revenue, 0) DESC, rp.id`,
            params,
        );
    }

    /** Leads created and units/revenue delivered, per calendar month inside the range. */
    async byMonth(r: DateRange, f: LeadFilters): Promise<MonthRow[]> {
        const params: unknown[] = [r.from, r.to];
        const cond = leadConditions(f, params);
        return this.db.query<MonthRow>(
            `SELECT m.month, COALESCE(c.leads, 0) AS leads,
              COALESCE(d.units, 0) AS units, COALESCE(d.revenue, 0) AS revenue
       FROM (
         SELECT to_char(date_trunc('month', ${CREATED}), 'YYYY-MM-01') AS month
         FROM leads l WHERE ${CREATED} BETWEEN $1 AND $2${cond}
         UNION
         SELECT to_char(date_trunc('month', d.delivery_date), 'YYYY-MM-01')
         FROM deliveries d JOIN leads l ON l.id = d.lead_id
         WHERE d.delivery_date BETWEEN $1 AND $2${cond}
       ) m
       LEFT JOIN (
         SELECT to_char(date_trunc('month', ${CREATED}), 'YYYY-MM-01') AS month, count(*) AS leads
         FROM leads l WHERE ${CREATED} BETWEEN $1 AND $2${cond} GROUP BY 1
       ) c ON c.month = m.month
       LEFT JOIN (
         SELECT to_char(date_trunc('month', d.delivery_date), 'YYYY-MM-01') AS month,
                count(*) AS units, sum(l.deal_value) AS revenue
         FROM deliveries d JOIN leads l ON l.id = d.lead_id
         WHERE d.delivery_date BETWEEN $1 AND $2${cond} GROUP BY 1
       ) d ON d.month = m.month
       ORDER BY m.month`,
            params,
        );
    }

    async targets(r: DateRange, branchId?: string): Promise<TargetRow[]> {
        const params: unknown[] = [`${r.from.slice(0, 7)}-01`, r.to];
        let cond = '';
        if (branchId) {
            params.push(branchId);
            cond = ' AND branch_id = $3';
        }
        return this.db.query<TargetRow>(
            `SELECT branch_id AS "branchId", month::text AS month,
              target_units AS units, target_revenue AS revenue
       FROM targets WHERE month BETWEEN $1::date AND $2::date${cond} ORDER BY branch_id, month`,
            params,
        );
    }

    /** How many leads created in the range reached each stage. */
    async stageReach(r: DateRange, f: LeadFilters): Promise<Array<{ status: string; n: number }>> {
        const params: unknown[] = [r.from, r.to];
        const cond = leadConditions(f, params);
        return this.db.query(
            `SELECT e.status, count(DISTINCT e.lead_id) AS n
       FROM lead_events e JOIN leads l ON l.id = e.lead_id
       WHERE ${CREATED} BETWEEN $1 AND $2${cond}
       GROUP BY e.status`,
            params,
        );
    }

    /** Lost leads by the last stage they reached and the reason given. */
    async lostBreakdown(r: DateRange, f: LeadFilters): Promise<LostRow[]> {
        const params: unknown[] = [r.from, r.to];
        const cond = leadConditions(f, params);
        return this.db.query<LostRow>(
            `SELECT ls.status AS stage, l.lost_reason AS reason, count(*) AS n,
              COALESCE(sum(l.deal_value), 0) AS value
       FROM leads l
       JOIN LATERAL (
         SELECT e.status FROM lead_events e
         WHERE e.lead_id = l.id AND e.status <> 'lost'
         ORDER BY e.ts DESC LIMIT 1
       ) ls ON true
       WHERE l.status = 'lost' AND ${CREATED} BETWEEN $1 AND $2${cond}
       GROUP BY ls.status, l.lost_reason`,
            params,
        );
    }

    async meta(): Promise<{
        branches: Array<{ id: string; name: string; city: string }>;
        reps: Array<{ id: string; name: string; branchId: string }>;
        sources: string[];
        models: string[];
    }> {
        const [branches, reps, sources, models] = await Promise.all([
            this.db.query<{ id: string; name: string; city: string }>(
                'SELECT id, name, city FROM branches ORDER BY id',
            ),
            this.db.query<{ id: string; name: string; branchId: string }>(
                `SELECT id, name, branch_id AS "branchId" FROM reps WHERE role = 'sales_officer' ORDER BY name`,
            ),
            this.db.query<{ v: string }>('SELECT DISTINCT source AS v FROM leads ORDER BY 1'),
            this.db.query<{ v: string }>('SELECT DISTINCT model AS v FROM leads ORDER BY 1'),
        ]);
        return { branches, reps, sources: sources.map((s) => s.v), models: models.map((m) => m.v) };
    }
}
