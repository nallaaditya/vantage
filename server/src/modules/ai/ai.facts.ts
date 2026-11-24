import { Injectable } from '@nestjs/common';
import { ForecastService } from '../forecast/forecast.service';
import { InsightsService } from '../insights/insights.service';
import { PatternsService } from '../insights/patterns.service';
import { SettingsService } from '../settings/settings.service';
import { insightsQuerySchema } from '../insights/insights.dto';
import { metricsQuerySchema, rankQuerySchema } from '../metrics/metrics.dto';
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

const dataNotes = (staleDays: number, months: number) => [
    'The latest day in the data is the as-of date and counts as today.',
    'Conversion is the share of leads created in the period that ended up delivered.',
    `Going cold means an open lead with no activity for ${staleDays} or more days.`,
    'Targets in this dataset are far above actual sales for every branch, so a gap to target is a data caveat, not proof of a failing branch.',
    'Fixable losses are leads lost to financing not approved or no response after follow-up.',
    'Amounts are in Indian rupees: 1 Cr is 10 million, 1 L is 100 thousand.',
    'Recoverable is the amount at stake times a realistic recovery rate, not a promise.',
    months < 12
        ? `The data covers only ${months} months, so do not claim seasonal patterns.`
        : 'There is at least a year of history, so seasonal patterns can be discussed.',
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
        private readonly patterns: PatternsService,
        private readonly settings: SettingsService,
    ) {}

    async build(scope: Scope): Promise<FactsPack> {
        const scoped = !!(scope.branchId || scope.repId);
        // the same "today" and the same going-cold rule the dashboard shows
        const { staleDays, asOf } = await this.settings.get();
        const common = { staleDays, ...(asOf ? { asOf } : {}) };
        const all = metricsQuerySchema.parse(common);
        const mine = metricsQuerySchema.parse({ ...common, ...scope });

        const [
            group,
            focus,
            repsRes,
            funnel,
            insightRes,
            outlook,
            meta,
            patternRes,
            repRank,
            branchRank,
        ] = await Promise.all([
            this.metrics.overview(all),
            scoped ? this.metrics.overview(mine) : Promise.resolve(null),
            this.metrics.reps(scope.repId ? { ...all, repId: scope.repId } : mine),
            this.metrics.funnel(mine),
            this.insights.list(insightsQuerySchema.parse({ ...common, ...scope, limit: 10 })),
            this.forecast.forecast(),
            this.metrics.meta(),
            this.patterns.list(mine),
            this.metrics.rank(rankQuerySchema.parse({ ...common, ...scope, dimension: 'rep' })),
            this.metrics.rank(rankQuerySchema.parse({ ...common, ...scope, dimension: 'branch' })),
        ]);

        const sources = await Promise.all(
            meta.sources.map(async (source) => {
                const o = await this.metrics.overview(
                    metricsQuerySchema.parse({ ...common, ...scope, source }),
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
            realisticallyRecoverable: money(i.recoverable),
            owner: i.owner.name ?? 'whole team',
            leadsOrDeals: i.count,
            details: Object.fromEntries(
                Object.entries(i.params).map(([k, v]) => [
                    k,
                    typeof v === 'number' && MONEY_PARAMS.has(k) ? money(v) : v,
                ]),
            ),
        }));

        const leakNames = {
            uncontacted: 'leadsNeverWorked',
            goingCold: 'leadsGoingCold',
            fixableLosses: 'lossesWeCouldHaveFixed',
            conversionGap: 'salesMissedByLaggingBranches',
        } as const;
        const moneyLeaks = Object.fromEntries(
            group.leaks.map((l) => [leakNames[l.key], { count: l.count, value: money(l.value) }]),
        );

        const ranked = (r: typeof repRank) =>
            r.rows.filter((x) => x.eligible).map((x) => ({ name: x.label, value: x.value }));
        const topBottom = (r: typeof repRank, fmt: (v: number | null) => string | null) => {
            const rows = ranked(r);
            const show = (x: { name: string; value: number | null }) => ({
                name: x.name,
                value: fmt(x.value),
            });
            return { best: rows.slice(0, 3).map(show), weakest: rows.slice(-3).map(show) };
        };

        const patternFacts = patternRes.items.slice(0, 6).map((p) => ({
            type: p.type,
            confidence: p.confidence,
            seenInPastDeals: p.evidenceCount,
            atStake: money(p.valueAtStake),
            realisticallyRecoverable: money(p.recoverable),
            owner: p.owner.name ?? 'whole team',
            details: p.params,
            suggestedSteps: p.steps,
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
                dataNotes: dataNotes(staleDays, patternRes.notes.months),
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
                moneyLeaks,
                rankings: {
                    repsByRevenue: topBottom(repRank, money),
                    branchesByRevenue: topBottom(branchRank, money),
                },
                repeatingPatterns: patternFacts,
                actions,
                forecast: forecastFacts,
            },
        };
    }
}
