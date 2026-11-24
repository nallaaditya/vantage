import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../core/database/database.service';
import { OpenStage, StageHistory } from './forecast.calc';

@Injectable()
export class ForecastRepository {
    constructor(private readonly db: DatabaseService) {}

    async latestDate(): Promise<string | null> {
        const rows = await this.db.query<{ d: string | null }>(
            'SELECT max(last_activity_at)::date::text AS d FROM leads',
        );
        return rows[0].d;
    }

    async firstDate(): Promise<string | null> {
        const rows = await this.db.query<{ d: string | null }>(
            'SELECT min(created_at)::date::text AS d FROM leads',
        );
        return rows[0].d;
    }

    branches(): Promise<Array<{ id: string; name: string }>> {
        return this.db.query('SELECT id, name FROM branches ORDER BY id');
    }

    /** Delivered revenue per branch in (from, to]. */
    revenueByBranch(
        from: string,
        to: string,
    ): Promise<Array<{ branchId: string; revenue: number }>> {
        return this.db.query(
            `SELECT l.branch_id AS "branchId", coalesce(sum(l.deal_value), 0) AS revenue
       FROM deliveries d JOIN leads l ON l.id = d.lead_id
       WHERE d.delivery_date > $1::date AND d.delivery_date <= $2::date
       GROUP BY l.branch_id`,
            [from, to],
        );
    }

    monthlyRevenue(from: string, to: string): Promise<Array<{ month: string; revenue: number }>> {
        return this.db.query(
            `SELECT to_char(date_trunc('month', d.delivery_date), 'YYYY-MM-DD') AS month,
              sum(l.deal_value) AS revenue
       FROM deliveries d JOIN leads l ON l.id = d.lead_id
       WHERE d.delivery_date >= $1::date AND d.delivery_date <= $2::date
       GROUP BY 1 ORDER BY 1`,
            [from, to],
        );
    }

    /** For every stage a lead passed through: how many settled leads reached it and how many were delivered. */
    async stageHistory(): Promise<Map<string, Map<string, StageHistory>>> {
        const rows = await this.db.query<{
            branchId: string;
            status: string;
            reached: number;
            delivered: number;
        }>(
            `SELECT l.branch_id AS "branchId", e.status,
              count(DISTINCT l.id) AS reached,
              count(DISTINCT l.id) FILTER (WHERE l.status = 'delivered') AS delivered
       FROM lead_events e JOIN leads l ON l.id = e.lead_id
       WHERE l.status IN ('delivered', 'lost')
       GROUP BY l.branch_id, e.status`,
        );
        const byBranch = new Map<string, Map<string, StageHistory>>();
        for (const r of rows) {
            const m = byBranch.get(r.branchId) ?? new Map<string, StageHistory>();
            m.set(r.status, { reached: r.reached, delivered: r.delivered });
            byBranch.set(r.branchId, m);
        }
        return byBranch;
    }

    async openPipeline(): Promise<Map<string, OpenStage[]>> {
        const rows = await this.db.query<{ branchId: string } & OpenStage>(
            `SELECT branch_id AS "branchId", status, count(*) AS count, coalesce(sum(deal_value), 0) AS value
       FROM leads WHERE status NOT IN ('delivered', 'lost') GROUP BY branch_id, status`,
        );
        const byBranch = new Map<string, OpenStage[]>();
        for (const { branchId, ...stage } of rows) {
            byBranch.set(branchId, [...(byBranch.get(branchId) ?? []), stage]);
        }
        return byBranch;
    }

    /** Average monthly revenue target over the three months up to `to`. */
    async avgTarget(to: string): Promise<Map<string, number>> {
        const rows = await this.db.query<{ branchId: string; avg: number }>(
            `SELECT branch_id AS "branchId", avg(target_revenue) AS avg
       FROM targets
       WHERE month <= $1::date AND month > ($1::date - interval '3 months')
       GROUP BY branch_id`,
            [to],
        );
        return new Map(rows.map((r) => [r.branchId, r.avg]));
    }
}
