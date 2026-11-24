import type { Funnel, Insights, Meta, Overview, Reps, WorkspaceStatus } from '@/shared/api/types';

export const status = (hasData: boolean): WorkspaceStatus => ({
    hasData,
    counts: { branches: 5, reps: 30, leads: hasData ? 510 : 0, targets: 35, deliveries: 160 },
    dataAsOf: hasData ? '2025-12-31' : null,
    lastImport: null,
});

export const meta: Meta = {
    asOf: '2025-12-31',
    minDate: '2025-06-01',
    branches: [{ id: 'B3', name: 'Lakeside Toyota', city: 'Bangalore' }],
    reps: [],
    sources: ['walk_in'],
    models: ['Fortuner'],
};

const metric = (value: number, over: Partial<Overview['kpis']['revenue']> = {}) => ({
    value,
    previous: null,
    deltaPct: null,
    target: null,
    attainment: null,
    status: 'neutral' as const,
    ...over,
});

export const overview: Overview = {
    asOf: '2025-12-31',
    range: { from: '2025-06-01', to: '2025-12-31' },
    previousRange: { from: '2024-10-30', to: '2025-05-31' },
    staleDays: 7,
    kpis: {
        revenue: metric(388_760_000, { target: 3_130_141_531, attainment: 0.124, status: 'bad' }),
        units: metric(160),
        leads: metric(510),
        conversion: metric(0.3137),
        avgDaysToDeliver: metric(18.3),
    },
    pipeline: { openCount: 62, openValue: 151_540_000, staleCount: 39, staleValue: 91_610_000 },
    trend: [
        { month: '2025-12-01', leads: 75, units: 52, revenue: 122_250_000, targetRevenue: null },
    ],
    pacing: {
        elapsedDays: 31,
        totalDays: 31,
        expectedShare: 1,
        actualShare: 0.25,
        targetRevenue: 481_375_905,
        projectedRevenue: 122_250_000,
        projectedAttainment: 0.25,
    },
    cumulative: [
        { day: '2025-12-30', revenue: 100_000_000, target: 470_000_000 },
        { day: '2025-12-31', revenue: 122_250_000, target: 481_375_905 },
    ],
    drivers: {
        volume: -17_911_250,
        conversion: 69_086_250,
        dealValue: -10_805_000,
        total: 40_370_000,
    },
    leaks: [
        { key: 'uncontacted', count: 5, value: 13_300_000 },
        { key: 'goingCold', count: 39, value: 91_610_000 },
        { key: 'fixableLosses', count: 4, value: 8_390_000 },
        { key: 'conversionGap', count: 0, value: 0 },
    ],
    branches: [
        {
            id: 'B3',
            name: 'Lakeside Toyota',
            city: 'Bangalore',
            leads: 79,
            units: 6,
            revenue: 10_670_000,
            targetRevenue: 500_000_000,
            attainment: 0.02,
            conversion: 0.076,
            avgDaysToDeliver: 19,
            status: 'bad',
            openCount: 4,
            openValue: 9_000_000,
            staleCount: 4,
            staleValue: 9_000_000,
        },
    ],
    headline: {
        key: 'headline.branchLagging',
        params: {
            branch: 'Lakeside Toyota',
            conversion: 7.6,
            groupConversion: 31.4,
            leads: 79,
            units: 6,
        },
    },
};

export const insights: Insights = {
    asOf: '2025-12-31',
    range: overview.range,
    summary: {
        valueAtStake: 100_000_000,
        recoverable: 25_000_000,
        bySeverity: { high: 1, medium: 0, low: 0 },
    },
    items: [
        {
            id: 'lagging_branch:B3',
            type: 'lagging_branch',
            severity: 'high',
            count: 19,
            valueAtStake: 46_170_000,
            branchId: 'B3',
            repId: null,
            recoverable: 11_542_500,
            owner: { kind: 'branch', name: 'Lakeside Toyota' },
            leadIds: [],
            params: {
                branch: 'Lakeside Toyota',
                conversion: 7.6,
                groupConversion: 31.4,
                leads: 79,
                units: 6,
                missedUnits: 19,
            },
        },
    ],
};

export const reps: Reps = {
    range: overview.range,
    asOf: '2025-12-31',
    groupConversion: 0.3137,
    items: [
        {
            id: 'SR16',
            name: 'Venkat Mishra',
            branchId: 'B3',
            branchName: 'Lakeside Toyota',
            leads: 22,
            units: 1,
            revenue: 1_010_000,
            conversion: 0.046,
            avgDaysToDeliver: 19,
            openCount: 2,
            openValue: 2_000_000,
            staleCount: 1,
            staleValue: 980_000,
        },
    ],
};

export const funnel: Funnel = {
    range: overview.range,
    stages: [
        { status: 'new', reached: 79, shareOfStart: 1, conversionFromPrevious: null, dropped: 0 },
        {
            status: 'contacted',
            reached: 40,
            shareOfStart: 0.5,
            conversionFromPrevious: 0.5,
            dropped: 39,
        },
    ],
    lost: {
        total: 69,
        value: 173_000_000,
        fixable: { count: 19, value: 45_000_000 },
        byStage: [{ status: 'new', count: 39 }],
        byReason: [
            { reason: 'Financing not approved', count: 10, value: 20_000_000, fixable: true },
        ],
        byStageReason: [{ status: 'new', reason: 'Financing not approved', count: 10 }],
    },
};

export const patterns = {
    asOf: '2025-12-31',
    range: overview.range,
    notes: { months: 7, seasonalityReliable: false },
    items: [
        {
            id: 'weak_source:social_media',
            type: 'weak_source' as const,
            confidence: 'high' as const,
            evidenceCount: 72,
            valueAtStake: 31_000_000,
            recoverable: 7_896_688,
            owner: { kind: 'team' as const, name: null },
            steps: ['shiftSpend', 'routeToBest'],
            params: {
                source: 'social_media',
                leads: 72,
                conversion: 13.9,
                groupConversion: 31.4,
                missedUnits: 13,
            },
        },
    ],
};
