import { Injectable } from '@nestjs/common';
import { ForecastService } from '../forecast/forecast.service';
import { InsightsService } from '../insights/insights.service';
import { insightsQuerySchema } from '../insights/insights.dto';
import { metricsQuerySchema } from '../metrics/metrics.dto';
import { MetricsService } from '../metrics/metrics.service';
import { date, days, money, percent } from './ai.format';

export interface Scope {
    branchId?: string;
    repId?: string;
}

/** Facts the model may use. Section names are shown to the user as "based on". */
export interface FactsPack {
    asOf: string;
    scopeLabel: string;
    facts: Record<string, unknown>;
}

const DATA_NOTES = [
    'The latest day in the data is the as-of date and counts as today.',
    'Conversion is the share of leads created in the period that ended up delivered.',
    'Going cold means an open lead with no activity for 7 or more days.',
    'Targets in this dataset are far above actual sales for every branch, so a gap to target is a data caveat, not proof of a failing branch.',
    'Fixable losses are leads lost to financing not approved or no response after follow-up.',
    'Amounts are in Indian rupees: 1 Cr is 10 million, 1 L is 100 thousand.',
];

const MONEY_PARAMS = new Set(['revenue', 'target', 'value']);

/**
 * Collects the numbers the dashboard already computes into one compact, pre-formatted pack, so the model
 * only ever reads figures it can copy. No customer names or phone numbers are included.
 */
@Injectable()
export class FactsBuilder {
    constructor(
        private readonly metrics: MetricsService,
        private readonly insights: InsightsService,
        private readonly forecast: ForecastService,
    ) {}

    async build(scope: Scope): Promise<FactsPack> {
        const scoped = !!(scope.branchId || scope.repId);
        const all = metricsQuerySchema.parse({});
        const mine = metricsQuerySchema.parse(scope);

        const [group, focus, repsRes, funnel, insightRes, outlook, meta] = await Promise.all([
            this.metrics.overview(all),
            scoped ? this.metrics.overview(mine) : Promise.resolve(null),
            this.metrics.reps(scope.repId ? { ...all, repId: scope.repId } : mine),
            this.metrics.funnel(mine),
            this.insights.list(insightsQuerySchema.parse({ ...scope, limit: 10 })),
            this.forecast.forecast(),
            this.metrics.meta(),
        ]);

        const sources = await Promise.all(
            meta.sources.map(async (source) => {
                const o = await this.metrics.overview(
                    metricsQuerySchema.parse({ ...scope, source }),
                );
                return {
                    source,
                    leads: o.kpis.leads.value,
                    delivered: o.kpis.units.value,
                    conversion: percent(o.kpis.conversion.value),
                };
            }),
        );

        const kpis = (o: typeof group) => ({
            revenue: money(o.kpis.revenue.value),
            carsDelivered: o.kpis.units.value,
            newLeads: o.kpis.leads.value,
            conversion: percent(o.kpis.conversion.value),
            daysToDeliver: days(o.kpis.avgDaysToDeliver.value),
            revenueChangeVsPreviousPeriod:
                o.kpis.revenue.deltaPct === null ? null : `${o.kpis.revenue.deltaPct}%`,
            openPipeline: { leads: o.pipeline.openCount, value: money(o.pipeline.openValue) },
            goingCold: { leads: o.pipeline.staleCount, value: money(o.pipeline.staleValue) },
        });

        const branchRows = group.branches
            .filter((b) => !scope.branchId || b.id === scope.branchId)
            .map((b) => ({
                name: b.name,
                city: b.city,
                revenue: money(b.revenue),
                carsDelivered: b.units,
                leads: b.leads,
                conversion: percent(b.conversion),
                daysToDeliver: days(b.avgDaysToDeliver),
                goingCold: { leads: b.staleCount, value: money(b.staleValue) },
            }));

        const repRows = repsRes.items.map((r) => ({
            name: r.name,
            branch: r.branchName,
            revenue: money(r.revenue),
            carsDelivered: r.units,
            leads: r.leads,
            conversion: percent(r.conversion),
            goingCold: r.staleCount,
        }));

        const actions = insightRes.items.map((i, n) => ({
            rank: n + 1,
            type: i.type,
            severity: i.severity,
            atStake: money(i.valueAtStake),
            leadsOrDeals: i.count,
            details: Object.fromEntries(
                Object.entries(i.params).map(([k, v]) => [
                    k,
                    typeof v === 'number' && MONEY_PARAMS.has(k) ? money(v) : v,
                ]),
            ),
        }));

        const f = outlook;
        const forecastFacts = f && {
            next30DaysAtCurrentPace: money(
                scope.branchId
                    ? f.branches.find((b) => b.id === scope.branchId)?.runRate
                    : f.group.runRate,
            ),
            openPipelineWeighted: money(
                scope.branchId
                    ? f.branches.find((b) => b.id === scope.branchId)?.weightedPipeline
                    : f.group.weightedPipeline,
            ),
            note: 'Weighted pipeline gives each open lead the historical chance of delivery for its stage.',
        };

        const label = scope.repId
            ? `rep ${repsRes.items[0]?.name ?? scope.repId}`
            : scope.branchId
              ? `branch ${branchRows[0]?.name ?? scope.branchId}`
              : 'the whole dealership group';

        return {
            asOf: group.asOf,
            scopeLabel: label,
            facts: {
                scope: label,
                asOf: date(group.asOf),
                period: `${date(group.range.from)} to ${date(group.range.to)}`,
                dataNotes: DATA_NOTES,
                group: kpis(group),
                ...(focus ? { thisScope: kpis(focus) } : {}),
                branches: branchRows,
                reps: repRows,
                sources,
                funnel: {
                    stages: funnel.stages.map((s) => ({
                        stage: s.status,
                        reached: s.reached,
                        shareOfStart: percent(s.shareOfStart),
                        conversionFromPrevious: percent(s.conversionFromPrevious),
                    })),
                    leadsLost: funnel.lost.total,
                    valueLost: money(funnel.lost.value),
                    fixableLosses: {
                        leads: funnel.lost.fixable.count,
                        value: money(funnel.lost.fixable.value),
                    },
                    lostReasons: funnel.lost.byReason.map((r) => ({
                        reason: r.reason,
                        leads: r.count,
                        fixable: r.fixable,
                    })),
                },
                actions,
                forecast: forecastFacts,
            },
        };
    }
}
