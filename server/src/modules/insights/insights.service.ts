import { Injectable } from '@nestjs/common';
import {
    FIXABLE_LOSS_REASONS,
    HEALTH_THRESHOLDS,
    LAGGING_CONVERSION_RATIO,
    MIN_LEADS_FOR_COMPARISON,
    MIN_LEADS_FOR_REP_COMPARISON,
} from '../../shared/constants/metrics.constants';
import { InsightType, Severity } from '../../shared/enums/insight.enum';
import { MetricsService } from '../metrics/metrics.service';
import { InsightItem, insightsQuerySchema } from './insights.dto';
import { InsightsRepository } from './insights.repository';
import {
    HIGH_DELAY_SHARE,
    missedSalesValue,
    rankInsights,
    severityForValue,
} from './insights.rules';
import type { z } from 'zod';

type InsightsQuery = z.output<typeof insightsQuerySchema>;

const pct = (v: number) => Math.round(v * 1000) / 10;

/**
 * Turns the numbers into a ranked to-do list. Each item says who, what, how many rupees are at
 * stake, and carries the values for a translated sentence (insights.<type>.title / summary / action).
 */
@Injectable()
export class InsightsService {
    constructor(
        private readonly metrics: MetricsService,
        private readonly repo: InsightsRepository,
    ) {}

    async list(q: InsightsQuery) {
        const { range, asOf, staleDays, filters } = await this.metrics.resolve(q);
        const [overview, reps, stale, overdue, fixable, delays] = await Promise.all([
            this.metrics.overview(q),
            this.metrics.reps(q),
            this.repo.staleByRep(asOf, staleDays, filters),
            this.repo.overdueByBranch(asOf, filters),
            this.repo.fixableLossesByBranch(range, FIXABLE_LOSS_REASONS, filters),
            this.repo.delays(range, filters),
        ]);

        const items: InsightItem[] = [];
        const groupConversion = overview.kpis.conversion.value;
        const { value: revenue } = overview.kpis.revenue;
        const units = overview.kpis.units.value;
        const avgDeal = revenue && units ? revenue / units : 0;

        for (const s of stale) {
            items.push({
                id: `${InsightType.StaleLeads}:${s.repId}`,
                type: InsightType.StaleLeads,
                severity: severityForValue(s.value),
                count: s.n,
                valueAtStake: s.value,
                branchId: s.branchId,
                repId: s.repId,
                leadIds: s.leadIds,
                params: {
                    rep: s.repName,
                    branch: s.branchName,
                    count: s.n,
                    days: staleDays,
                    oldestDays: s.oldestDays,
                },
            });
        }

        for (const o of overdue) {
            items.push({
                id: `${InsightType.OverdueDeals}:${o.branchId}`,
                type: InsightType.OverdueDeals,
                severity: severityForValue(o.value),
                count: o.n,
                valueAtStake: o.value,
                branchId: o.branchId,
                repId: null,
                leadIds: o.leadIds,
                params: { branch: o.branchName, count: o.n, maxOverdueDays: o.maxOverdueDays },
            });
        }

        if (groupConversion !== null && groupConversion > 0) {
            for (const b of overview.branches) {
                if (
                    b.leads >= MIN_LEADS_FOR_COMPARISON &&
                    b.conversion !== null &&
                    b.conversion < groupConversion * LAGGING_CONVERSION_RATIO
                ) {
                    const missed = missedSalesValue(
                        b.leads,
                        b.conversion,
                        groupConversion,
                        avgDeal,
                    );
                    items.push({
                        id: `${InsightType.LaggingBranch}:${b.id}`,
                        type: InsightType.LaggingBranch,
                        severity: Severity.High,
                        count: missed.missedUnits,
                        valueAtStake: missed.value,
                        branchId: b.id,
                        repId: null,
                        leadIds: [],
                        params: {
                            branch: b.name,
                            conversion: pct(b.conversion),
                            groupConversion: pct(groupConversion),
                            leads: b.leads,
                            units: b.units,
                            missedUnits: missed.missedUnits,
                        },
                    });
                }
            }

            for (const r of reps.items) {
                if (
                    r.leads >= MIN_LEADS_FOR_REP_COMPARISON &&
                    r.conversion !== null &&
                    r.conversion < groupConversion * LAGGING_CONVERSION_RATIO
                ) {
                    const missed = missedSalesValue(
                        r.leads,
                        r.conversion,
                        groupConversion,
                        avgDeal,
                    );
                    items.push({
                        id: `${InsightType.LaggingRep}:${r.id}`,
                        type: InsightType.LaggingRep,
                        severity: severityForValue(missed.value),
                        count: missed.missedUnits,
                        valueAtStake: missed.value,
                        branchId: r.branchId,
                        repId: r.id,
                        leadIds: [],
                        params: {
                            rep: r.name,
                            branch: r.branchName,
                            conversion: pct(r.conversion),
                            groupConversion: pct(groupConversion),
                            leads: r.leads,
                            units: r.units,
                            missedUnits: missed.missedUnits,
                        },
                    });
                }
            }
        }

        const rev = overview.kpis.revenue;
        if (
            rev.attainment !== null &&
            rev.target !== null &&
            rev.attainment < HEALTH_THRESHOLDS.warn
        ) {
            // Capped at medium: the sample targets are far above what the data could reach, so the gap
            // would otherwise outrank every actionable item.
            items.push({
                id: `${InsightType.BehindTarget}:all`,
                type: InsightType.BehindTarget,
                severity: Severity.Medium,
                count: 0,
                valueAtStake: Math.max(rev.target - (rev.value ?? 0), 0),
                branchId: filters.branchId ?? null,
                repId: null,
                leadIds: [],
                params: {
                    attainment: pct(rev.attainment),
                    revenue: rev.value ?? 0,
                    target: rev.target,
                },
            });
        }

        for (const f of fixable) {
            items.push({
                id: `${InsightType.FixableLosses}:${f.branchId}`,
                type: InsightType.FixableLosses,
                severity: severityForValue(f.value),
                count: f.n,
                valueAtStake: f.value,
                branchId: f.branchId,
                repId: null,
                leadIds: [],
                params: { branch: f.branchName, count: f.n, topReason: f.topReason },
            });
        }

        const { summary, topReason } = delays;
        if (summary.delayed > 0) {
            const share = summary.delayed / summary.total;
            items.push({
                id: `${InsightType.DeliveryDelays}:all`,
                type: InsightType.DeliveryDelays,
                severity:
                    share >= HIGH_DELAY_SHARE ? Severity.High : severityForValue(summary.value),
                count: summary.delayed,
                valueAtStake: summary.value,
                branchId: filters.branchId ?? null,
                repId: null,
                leadIds: [],
                params: {
                    count: summary.delayed,
                    total: summary.total,
                    share: pct(share),
                    topReason: topReason?.reason ?? '',
                    topReasonCount: topReason?.n ?? 0,
                },
            });
        }

        return { asOf, range, items: rankInsights(items).slice(0, q.limit) };
    }
}
