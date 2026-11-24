import { HttpStatus, Injectable } from '@nestjs/common';
import { ApiException } from '../../core/http/api-exception';
import {
    addDays,
    daysInMonth,
    DateRange,
    MonthlyTarget,
    previousRange,
    prorateTargets,
} from '../../shared/dates';
import { ErrorCode } from '../../shared/enums/error-code.enum';
import { FUNNEL_STAGES } from '../../shared/enums/lead.enum';
import { MetricsQuery } from './metrics.dto';
import { SettingsService } from '../settings/settings.service';
import type { Rules } from '../settings/settings.registry';
import { buildHeadline, deltaPct, Health, healthFor, ratio, relativeHealth } from './metrics.calc';
import { BranchRow, LeadFilters, MetricsRepository, Totals } from './metrics.repository';

export interface ResolvedQuery {
    range: DateRange;
    asOf: string;
    staleDays: number;
    filters: LeadFilters;
    rules: Rules;
}

const round = (v: number | null, digits = 4): number | null =>
    v === null ? null : Math.round(v * 10 ** digits) / 10 ** digits;

@Injectable()
export class MetricsService {
    constructor(
        private readonly repo: MetricsRepository,
        private readonly settings: SettingsService,
    ) {}

    /** Fills defaults: asOf = latest activity in the data, to = asOf, from = first lead. */
    async resolve(q: MetricsQuery): Promise<ResolvedQuery> {
        const [{ minDate, asOf: dataAsOf }, { rules }] = await Promise.all([
            this.repo.bounds(),
            this.settings.get(),
        ]);
        if (!minDate || !dataAsOf) {
            throw new ApiException(ErrorCode.NO_DATA, HttpStatus.CONFLICT);
        }
        const asOf = q.asOf ?? dataAsOf;
        const range = { from: q.from ?? minDate, to: q.to ?? asOf };
        if (range.from > range.to) {
            throw new ApiException(ErrorCode.VALIDATION_FAILED, HttpStatus.BAD_REQUEST, {
                message: 'from must not be after to',
            });
        }
        return {
            range,
            asOf,
            staleDays: q.staleDays,
            filters: { branchId: q.branchId, repId: q.repId, source: q.source, model: q.model },
            rules,
        };
    }

    async meta() {
        const [bounds, rest] = await Promise.all([this.repo.bounds(), this.repo.meta()]);
        return { asOf: bounds.asOf, minDate: bounds.minDate, ...rest };
    }

    async overview(q: MetricsQuery) {
        const { range, asOf, staleDays, filters, rules } = await this.resolve(q);
        const prev = previousRange(range);

        // Targets exist per branch per month; they only compare to numbers that are not narrowed further.
        const targetsComparable = !filters.repId && !filters.source && !filters.model;

        const [cur, before, pipeline, branchRows, months, targetRows] = await Promise.all([
            this.repo.totals(range, filters),
            this.repo.totals(prev, filters),
            this.repo.pipeline(asOf, staleDays, filters),
            this.repo.byBranch(range, asOf, staleDays, filters),
            this.repo.byMonth(range, filters),
            targetsComparable ? this.repo.targets(range, filters.branchId) : Promise.resolve([]),
        ]);

        const monthly = (rows: typeof targetRows): MonthlyTarget[] => {
            const byMonth = new Map<string, MonthlyTarget>();
            for (const t of rows) {
                const m = byMonth.get(t.month) ?? { month: t.month, units: 0, revenue: 0 };
                m.units += t.units;
                m.revenue += t.revenue;
                byMonth.set(t.month, m);
            }
            return [...byMonth.values()];
        };
        const curTarget = targetsComparable ? prorateTargets(monthly(targetRows), range) : null;

        const metric = (
            value: number | null,
            previous: number | null,
            target: number | null = null,
            withHealth = false,
        ) => {
            const attainment = ratio(value, target);
            return {
                value: round(value),
                previous: round(previous),
                deltaPct: deltaPct(value, previous),
                target: target === null ? null : round(target, 1),
                attainment: round(attainment),
                status: withHealth ? healthFor(attainment, rules.health) : ('neutral' as Health),
            };
        };

        const conversion = (t: Totals) => ratio(t.cohortDelivered, t.leads);
        const revenueAttainment = ratio(cur.revenue, curTarget?.revenue ?? null);

        const branches = branchRows.map((b) =>
            this.branchRow(b, range, targetRows, targetsComparable, rules),
        );
        if (rules.healthMode === 'relative') {
            const ranked = relativeHealth(branches.map((b) => b.attainment));
            branches.forEach((b, i) => (b.status = ranked[i]));
        }
        const headline = buildHeadline({
            groupConversion: conversion(cur),
            revenueAttainment,
            staleCount: pipeline.staleCount,
            rules,
            branches: branches.map((b) => ({
                name: b.name,
                leads: b.leads,
                units: b.units,
                conversion: b.conversion,
            })),
        });

        const trendTargets = monthly(targetRows);
        const trend = months.map((m) => {
            const monthEnd = addDays(m.month, daysInMonth(m.month) - 1);
            const slice = {
                from: m.month > range.from ? m.month : range.from,
                to: monthEnd < range.to ? monthEnd : range.to,
            };
            return {
                month: m.month,
                leads: m.leads,
                units: m.units,
                revenue: m.revenue,
                targetRevenue: targetsComparable
                    ? prorateTargets(trendTargets, slice).revenue
                    : null,
            };
        });

        return {
            asOf,
            range,
            previousRange: prev,
            staleDays,
            kpis: {
                revenue: metric(cur.revenue, before.revenue, curTarget?.revenue ?? null, true),
                units: metric(cur.units, before.units, curTarget?.units ?? null, true),
                leads: metric(cur.leads, before.leads),
                conversion: metric(conversion(cur), conversion(before)),
                avgDaysToDeliver: metric(cur.avgDays, before.avgDays),
            },
            pipeline,
            trend,
            branches,
            headline,
        };
    }

    private branchRow(
        b: BranchRow,
        range: DateRange,
        targetRows: Awaited<ReturnType<MetricsRepository['targets']>>,
        comparable: boolean,
        rules: Rules,
    ) {
        const mine: MonthlyTarget[] = targetRows
            .filter((t) => t.branchId === b.id)
            .map((t) => ({ month: t.month, units: t.units, revenue: t.revenue }));
        const target = comparable ? prorateTargets(mine, range) : null;
        const attainment = ratio(b.revenue, target?.revenue ?? null);
        return {
            id: b.id,
            name: b.name,
            city: b.city,
            leads: b.leads,
            units: b.units,
            revenue: b.revenue,
            targetRevenue: target?.revenue ?? null,
            attainment: round(attainment),
            conversion: round(ratio(b.cohortDelivered, b.leads)),
            avgDaysToDeliver: round(b.avgDays, 1),
            status: healthFor(attainment, rules.health) as Health,
            openCount: b.openCount,
            openValue: b.openValue,
            staleCount: b.staleCount,
            staleValue: b.staleValue,
        };
    }

    async reps(q: MetricsQuery) {
        const { range, asOf, staleDays, filters } = await this.resolve(q);
        const [rows, total] = await Promise.all([
            this.repo.byRep(range, asOf, staleDays, filters),
            this.repo.totals(range, { ...filters, repId: undefined }),
        ]);
        return {
            range,
            asOf,
            groupConversion: round(ratio(total.cohortDelivered, total.leads)),
            items: rows.map((r) => ({
                id: r.id,
                name: r.name,
                branchId: r.branchId,
                branchName: r.branchName,
                leads: r.leads,
                units: r.units,
                revenue: r.revenue,
                conversion: round(ratio(r.cohortDelivered, r.leads)),
                avgDaysToDeliver: round(r.avgDays, 1),
                openCount: r.openCount,
                openValue: r.openValue,
                staleCount: r.staleCount,
                staleValue: r.staleValue,
            })),
        };
    }

    async funnel(q: MetricsQuery) {
        const { range, filters, rules } = await this.resolve(q);
        const fixableReasons = rules.fixableLossReasons;
        const [reach, lostRows] = await Promise.all([
            this.repo.stageReach(range, filters),
            this.repo.lostBreakdown(range, filters),
        ]);
        const reached = new Map(reach.map((r) => [r.status, r.n]));
        const start = reached.get(FUNNEL_STAGES[0]) ?? 0;

        const stages = FUNNEL_STAGES.map((status, i) => {
            const n = reached.get(status) ?? 0;
            const prevN = i === 0 ? null : (reached.get(FUNNEL_STAGES[i - 1]) ?? 0);
            return {
                status,
                reached: n,
                shareOfStart: round(ratio(n, start)),
                conversionFromPrevious: round(ratio(n, prevN)),
                dropped: prevN === null ? 0 : Math.max(prevN - n, 0),
            };
        });

        const reasonKey = (r: string | null) => r ?? 'Unknown';
        const byStage = new Map<string, number>();
        const byReason = new Map<string, { count: number; value: number }>();
        let total = 0;
        let value = 0;
        const fixable = { count: 0, value: 0 };
        for (const row of lostRows) {
            total += row.n;
            value += row.value;
            byStage.set(row.stage, (byStage.get(row.stage) ?? 0) + row.n);
            const key = reasonKey(row.reason);
            const cur = byReason.get(key) ?? { count: 0, value: 0 };
            byReason.set(key, { count: cur.count + row.n, value: cur.value + row.value });
            if (fixableReasons.includes(key)) {
                fixable.count += row.n;
                fixable.value += row.value;
            }
        }

        return {
            range,
            stages,
            lost: {
                total,
                value,
                fixable,
                byStage: FUNNEL_STAGES.filter((s) => byStage.has(s)).map((status) => ({
                    status,
                    count: byStage.get(status) ?? 0,
                })),
                byReason: [...byReason.entries()]
                    .map(([reason, v]) => ({
                        reason,
                        ...v,
                        fixable: fixableReasons.includes(reason),
                    }))
                    .sort((a, b) => b.count - a.count),
                byStageReason: lostRows
                    .map((r) => ({ status: r.stage, reason: reasonKey(r.reason), count: r.n }))
                    .sort((a, b) => b.count - a.count),
            },
        };
    }
}
