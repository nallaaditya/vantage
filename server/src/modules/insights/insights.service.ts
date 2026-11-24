import { Injectable } from '@nestjs/common';
import { InsightType, Severity } from '../../shared/enums/insight.enum';
import { MetricsService } from '../metrics/metrics.service';
import { InsightItem, insightsQuerySchema, RawInsight } from './insights.dto';
import { InsightsRepository } from './insights.repository';
import { missedSalesValue, rankInsights, severityForValue as severity } from './insights.rules';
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
        const { range, asOf, staleDays, filters, rules } = await this.metrics.resolve(q);
        const severityForValue = (value: number) => severity(value, rules.severity);
        const [overview, reps, stale, overdue, fixable, delays] = await Promise.all([
            this.metrics.overview(q),
            this.metrics.reps(q),
            this.repo.staleByRep(asOf, staleDays, filters),
            this.repo.overdueByBranch(asOf, filters),
            this.repo.fixableLossesByBranch(range, rules.fixableLossReasons, filters),
            this.repo.delays(range, filters),
        ]);

        const items: RawInsight[] = [];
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
                    b.leads >= rules.minLeadsBranch &&
                    b.conversion !== null &&
                    b.conversion < groupConversion * rules.laggingRatio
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
                    r.leads >= rules.minLeadsRep &&
                    r.conversion !== null &&
                    r.conversion < groupConversion * rules.laggingRatio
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
            rules.healthMode === 'target' &&
            rev.attainment !== null &&
            rev.target !== null &&
            rev.attainment < rules.health.warn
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
                    share >= rules.highDelayShare ? Severity.High : severityForValue(summary.value),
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

        const ranked: InsightItem[] = rankInsights(items).map((i) => ({
            ...i,
            recoverable: Math.round(i.valueAtStake * rules.recoveryRates[i.type]),
            owner:
                typeof i.params.rep === 'string'
                    ? { kind: 'rep', name: i.params.rep }
                    : typeof i.params.branch === 'string'
                      ? { kind: 'branch', name: i.params.branch }
                      : { kind: 'team', name: null },
        }));
        const totals = {
            valueAtStake: ranked.reduce((n, i) => n + i.valueAtStake, 0),
            recoverable: ranked.reduce((n, i) => n + i.recoverable, 0),
            bySeverity: {
                high: ranked.filter((i) => i.severity === Severity.High).length,
                medium: ranked.filter((i) => i.severity === Severity.Medium).length,
                low: ranked.filter((i) => i.severity === Severity.Low).length,
            },
        };

        return { asOf, range, summary: totals, items: ranked.slice(0, q.limit) };
    }
}
