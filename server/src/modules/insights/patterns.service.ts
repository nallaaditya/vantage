import { Injectable } from '@nestjs/common';
import { diffDays } from '../../shared/dates';
import { MetricsRepository } from '../metrics/metrics.repository';
import { MetricsService } from '../metrics/metrics.service';
import { MetricsQuery } from '../metrics/metrics.dto';
import { missedSalesValue } from './insights.rules';
import type { PatternType } from './insights.dto';
import { InsightsRepository } from './insights.repository';
import {
    calcRatio,
    concentratedLosses,
    confidenceFor,
    MIN_EVIDENCE,
    stepsForReason,
} from './patterns.calc';

type Params = Record<string, string | number>;
interface Pattern {
    id: string;
    type: PatternType;
    confidence: 'high' | 'medium' | 'low';
    evidenceCount: number;
    valueAtStake: number;
    recoverable: number;
    owner: { kind: 'branch' | 'team'; name: string | null };
    steps: string[];
    params: Params;
}

const pct = (v: number) => Math.round(v * 1000) / 10;

/**
 * Finds what repeats in the history and says what to do about it. Every pattern carries how many
 * past deals it rests on, so a reader can judge it. Only patterns the data can prove are reported.
 */
@Injectable()
export class PatternsService {
    constructor(
        private readonly metrics: MetricsService,
        private readonly metricsRepo: MetricsRepository,
        private readonly repo: InsightsRepository,
    ) {}

    async list(q: MetricsQuery) {
        const { range, asOf, filters, rules } = await this.metrics.resolve(q);
        const [lost, sources, models, total, bounds] = await Promise.all([
            this.repo.lossByBranchReason(range, filters),
            this.metricsRepo.byDimension(range, 'source', filters),
            this.metricsRepo.byDimension(range, 'model', filters),
            this.metricsRepo.totals(range, filters),
            this.metricsRepo.bounds(),
        ]);
        const items: Pattern[] = [];
        const rate = (id: keyof typeof rules.recoveryRates) => rules.recoveryRates[id];

        // 1. A branch that keeps losing deals to the same reason
        for (const r of concentratedLosses(lost)) {
            const value = Number(r.value);
            items.push({
                id: `loss_concentration:${r.branchId}:${r.reason}`,
                type: 'loss_concentration',
                confidence: confidenceFor(r.n),
                evidenceCount: r.n,
                valueAtStake: value,
                recoverable: Math.round(value * rate('fixable_losses')),
                owner: { kind: 'branch', name: r.branchName },
                steps: stepsForReason(r.reason),
                params: {
                    branch: r.branchName,
                    reason: r.reason,
                    count: r.n,
                    share: pct(r.share),
                    groupShare: pct(r.groupShare),
                },
            });
        }

        // 2. A lead source that brings leads but few deliveries
        const groupConv = calcRatio(Number(total.cohortDelivered), Number(total.leads));
        const avgDeal = Number(total.units) ? Number(total.revenue) / Number(total.units) : 0;
        if (groupConv) {
            for (const s of sources) {
                const leads = Number(s.leads);
                const conv = calcRatio(Number(s.cohortDelivered), leads);
                if (
                    leads >= rules.minLeadsBranch &&
                    conv !== null &&
                    conv < groupConv * rules.laggingRatio
                ) {
                    const missed = missedSalesValue(leads, conv, groupConv, avgDeal);
                    items.push({
                        id: `weak_source:${s.key}`,
                        type: 'weak_source',
                        confidence: confidenceFor(leads),
                        evidenceCount: leads,
                        valueAtStake: missed.value,
                        recoverable: Math.round(missed.value * rate('lagging_branch')),
                        owner: { kind: 'team', name: null },
                        steps: ['shiftSpend', 'routeToBest'],
                        params: {
                            source: s.label,
                            leads,
                            conversion: pct(conv),
                            groupConversion: pct(groupConv),
                            missedUnits: missed.missedUnits,
                        },
                    });
                }
            }
        }

        // 3. A model that takes much longer to deliver than the rest
        const groupDays = total.avgDays === null ? null : Number(total.avgDays);
        if (groupDays) {
            for (const m of models) {
                const units = Number(m.units);
                const days = m.avgDays === null ? null : Number(m.avgDays);
                if (
                    units >= MIN_EVIDENCE &&
                    days !== null &&
                    days > groupDays * (2 - rules.laggingRatio)
                ) {
                    const value = Number(m.revenue);
                    items.push({
                        id: `slow_model:${m.key}`,
                        type: 'slow_model',
                        confidence: confidenceFor(units),
                        evidenceCount: units,
                        valueAtStake: value,
                        recoverable: Math.round(value * rate('delivery_delays')),
                        owner: { kind: 'team', name: null },
                        steps: ['checkStock', 'checkFinance'],
                        params: {
                            model: m.label,
                            units,
                            days: Math.round(days * 10) / 10,
                            groupDays: Math.round(groupDays * 10) / 10,
                        },
                    });
                }
            }
        }

        items.sort((a, b) => b.recoverable - a.recoverable || b.evidenceCount - a.evidenceCount);
        const months =
            bounds.minDate && bounds.asOf
                ? Math.floor(diffDays(bounds.minDate, bounds.asOf) / 30)
                : 0;
        return {
            asOf,
            range,
            notes: { months, seasonalityReliable: months >= 12 },
            items,
        };
    }
}
