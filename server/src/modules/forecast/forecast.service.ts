import { Injectable } from '@nestjs/common';
import { addDays, diffDays } from '../../shared/dates';
import { OPEN_STAGES, runRate, StageHistory, weightedPipeline } from './forecast.calc';
import { ForecastRepository } from './forecast.repository';

/** Delivered revenue over this many days sets the run-rate (or fewer when the data is shorter). */
const RUN_RATE_DAYS = 90;
const OUTLOOK_DAYS = 30;
const HISTORY_MONTHS = 6;

const monthStart = (d: string) => `${d.slice(0, 7)}-01`;

const merge = (maps: Iterable<Map<string, StageHistory>>): Map<string, StageHistory> => {
    const out = new Map<string, StageHistory>();
    for (const m of maps) {
        for (const [stage, h] of m) {
            const cur = out.get(stage) ?? { reached: 0, delivered: 0 };
            out.set(stage, {
                reached: cur.reached + h.reached,
                delivered: cur.delivered + h.delivered,
            });
        }
    }
    return out;
};

@Injectable()
export class ForecastService {
    constructor(private readonly repo: ForecastRepository) {}

    async forecast(asOfParam?: string) {
        const [latest, first] = await Promise.all([this.repo.latestDate(), this.repo.firstDate()]);
        const asOf = asOfParam ?? latest;
        if (!asOf || !first) return null;

        const windowStart = addDays(asOf, -RUN_RATE_DAYS);
        const windowDays = Math.max(1, Math.min(RUN_RATE_DAYS, diffDays(first, asOf) + 1));
        const historyFrom = monthStart(addDays(monthStart(asOf), -(HISTORY_MONTHS - 1) * 28));

        const [branches, revenue, history, perBranchHistory, open, targets] = await Promise.all([
            this.repo.branches(),
            this.repo.revenueByBranch(windowStart, asOf),
            this.repo.monthlyRevenue(historyFrom, asOf),
            this.repo.stageHistory(),
            this.repo.openPipeline(),
            this.repo.avgTarget(asOf),
        ]);
        const groupHistory = merge(perBranchHistory.values());
        const revenueOf = new Map(revenue.map((r) => [r.branchId, r.revenue]));

        const row = (
            id: string,
            name: string,
            stages: ReturnType<typeof open.get>,
            own: Map<string, StageHistory>,
            rev: number,
            target: number | null,
        ) => {
            const openStages = stages ?? [];
            const wp = weightedPipeline(openStages, own, groupHistory);
            const rr = runRate(rev, windowDays, OUTLOOK_DAYS);
            return {
                id,
                name,
                runRate: rr,
                openCount: openStages.reduce((n, s) => n + s.count, 0),
                openValue: openStages.reduce((n, s) => n + s.value, 0),
                weightedPipeline: wp.value,
                basis: wp.basis,
                avgMonthlyTarget: target,
                /** Months of the current run-rate the weighted pipeline would cover */
                coverage: rr > 0 ? wp.value / rr : null,
            };
        };

        const rows = branches.map((b) =>
            row(
                b.id,
                b.name,
                open.get(b.id),
                perBranchHistory.get(b.id) ?? new Map(),
                revenueOf.get(b.id) ?? 0,
                targets.get(b.id) ?? null,
            ),
        );
        const allOpen = [...open.values()].flat();
        const stageTotals = new Map<string, { count: number; value: number }>();
        for (const s of allOpen) {
            const cur = stageTotals.get(s.status) ?? { count: 0, value: 0 };
            stageTotals.set(s.status, { count: cur.count + s.count, value: cur.value + s.value });
        }
        // the group is the sum of its branches, so its pipeline value is too (not re-weighted by group rates)
        const group = {
            ...row(
                'ALL',
                'ALL',
                [...stageTotals].map(([status, v]) => ({ status: status as never, ...v })),
                groupHistory,
                revenue.reduce((n, r) => n + r.revenue, 0),
                [...targets.values()].reduce((n, v) => n + v, 0) || null,
            ),
            weightedPipeline: rows.reduce((n, r) => n + r.weightedPipeline, 0),
        };
        group.coverage = group.runRate > 0 ? group.weightedPipeline / group.runRate : null;

        return {
            asOf,
            outlookDays: OUTLOOK_DAYS,
            runRateDays: windowDays,
            group,
            branches: rows,
            history,
            stageRates: [...groupHistory]
                .filter(([status]) => OPEN_STAGES.includes(status as never))
                .map(([status, h]) => ({
                    status,
                    reached: h.reached,
                    delivered: h.delivered,
                    rate: h.reached ? h.delivered / h.reached : 0,
                })),
        };
    }
}
