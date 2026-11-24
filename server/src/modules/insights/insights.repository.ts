import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../core/database/database.service';
import { DateRange } from '../../shared/dates';
import {
    ACTIVITY,
    CREATED,
    LeadFilters,
    OPEN,
    leadConditions,
} from '../metrics/metrics.repository';

export interface StaleByRep {
    repId: string;
    repName: string;
    branchId: string;
    branchName: string;
    n: number;
    value: number;
    oldestDays: number;
    leadIds: string[];
}

export interface OverdueByBranch {
    branchId: string;
    branchName: string;
    n: number;
    value: number;
    maxOverdueDays: number;
    leadIds: string[];
}

export interface FixableByBranch {
    branchId: string;
    branchName: string;
    n: number;
    value: number;
    topReason: string;
}

export interface DelaySummary {
    delayed: number;
    total: number;
    value: number;
}

/** SQL behind the insight rules that need lead-level detail. */
@Injectable()
export class InsightsRepository {
    constructor(private readonly db: DatabaseService) {}

    /** Lost leads by branch and reason: the raw material for "this branch keeps losing to X". */
    lossByBranchReason(
        r: DateRange,
        f: LeadFilters,
    ): Promise<
        Array<{ branchId: string; branchName: string; reason: string; n: number; value: number }>
    > {
        const params: unknown[] = [r.from, r.to];
        const cond = leadConditions(f, params);
        return this.db.query(
            `SELECT l.branch_id AS "branchId", b.name AS "branchName",
              COALESCE(l.lost_reason, 'Unknown') AS reason, count(*) AS n,
              COALESCE(sum(l.deal_value), 0) AS value
       FROM leads l JOIN branches b ON b.id = l.branch_id
       WHERE l.status = 'lost' AND ${CREATED} BETWEEN $1 AND $2${cond}
       GROUP BY 1, 2, 3`,
            params,
        );
    }

    staleByRep(asOf: string, staleDays: number, f: LeadFilters, limit = 8): Promise<StaleByRep[]> {
        const params: unknown[] = [asOf, staleDays];
        const cond = leadConditions(f, params);
        return this.db.query<StaleByRep>(
            `SELECT l.rep_id AS "repId", rp.name AS "repName", l.branch_id AS "branchId",
              b.name AS "branchName", count(*) AS n, sum(l.deal_value) AS value,
              max($1::date - ${ACTIVITY}) AS "oldestDays",
              (array_agg(l.id ORDER BY l.deal_value DESC))[1:5] AS "leadIds"
       FROM leads l
       JOIN reps rp ON rp.id = l.rep_id
       JOIN branches b ON b.id = l.branch_id
       WHERE ${OPEN} AND $1::date - ${ACTIVITY} >= $2${cond}
       GROUP BY l.rep_id, rp.name, l.branch_id, b.name
       ORDER BY value DESC
       LIMIT ${limit}`,
            params,
        );
    }

    /** Deals past their expected close date that are still not delivered. */
    overdueByBranch(asOf: string, f: LeadFilters): Promise<OverdueByBranch[]> {
        const params: unknown[] = [asOf];
        const cond = leadConditions(f, params);
        return this.db.query<OverdueByBranch>(
            `SELECT l.branch_id AS "branchId", b.name AS "branchName", count(*) AS n,
              sum(l.deal_value) AS value, max($1::date - l.expected_close_date) AS "maxOverdueDays",
              (array_agg(l.id ORDER BY l.deal_value DESC))[1:5] AS "leadIds"
       FROM leads l JOIN branches b ON b.id = l.branch_id
       WHERE l.status IN ('negotiation', 'order_placed')
         AND l.expected_close_date < $1::date${cond}
       GROUP BY l.branch_id, b.name
       ORDER BY value DESC`,
            params,
        );
    }

    fixableLossesByBranch(
        r: DateRange,
        reasons: readonly string[],
        f: LeadFilters,
        limit = 5,
    ): Promise<FixableByBranch[]> {
        const params: unknown[] = [r.from, r.to, [...reasons]];
        const cond = leadConditions(f, params);
        return this.db.query<FixableByBranch>(
            `SELECT l.branch_id AS "branchId", b.name AS "branchName", count(*) AS n,
              sum(l.deal_value) AS value,
              mode() WITHIN GROUP (ORDER BY l.lost_reason) AS "topReason"
       FROM leads l JOIN branches b ON b.id = l.branch_id
       WHERE l.status = 'lost' AND l.lost_reason = ANY($3::text[])
         AND ${CREATED} BETWEEN $1 AND $2${cond}
       GROUP BY l.branch_id, b.name
       ORDER BY value DESC
       LIMIT ${limit}`,
            params,
        );
    }

    async delays(
        r: DateRange,
        f: LeadFilters,
    ): Promise<{ summary: DelaySummary; topReason: { reason: string; n: number } | null }> {
        const params: unknown[] = [r.from, r.to];
        const cond = leadConditions(f, params);
        const [summary] = await this.db.query<DelaySummary>(
            `SELECT count(*) FILTER (WHERE d.delay_reason IS NOT NULL) AS delayed,
              count(*) AS total,
              COALESCE(sum(l.deal_value) FILTER (WHERE d.delay_reason IS NOT NULL), 0) AS value
       FROM deliveries d JOIN leads l ON l.id = d.lead_id
       WHERE d.delivery_date BETWEEN $1 AND $2${cond}`,
            params,
        );
        const top = await this.db.query<{ reason: string; n: number }>(
            `SELECT d.delay_reason AS reason, count(*) AS n
       FROM deliveries d JOIN leads l ON l.id = d.lead_id
       WHERE d.delay_reason IS NOT NULL AND d.delivery_date BETWEEN $1 AND $2${cond}
       GROUP BY d.delay_reason ORDER BY n DESC LIMIT 1`,
            params,
        );
        return { summary, topReason: top[0] ?? null };
    }
}
