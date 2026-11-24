import { useSettings } from '@/shared/api/hooks';
import type { Settings } from '@/shared/api/types';

export type Dashboard = Settings['dashboard'];
export type WidgetLayout = Dashboard['widgets'][number];
export type KpiLayout = Dashboard['kpis'][number];

/** Every widget the Overview can show, in its default order. */
export const OVERVIEW_WIDGETS: readonly WidgetLayout[] = [
    { id: 'headline', visible: true, width: 'full' },
    { id: 'pace', visible: true, width: 'full' },
    { id: 'kpis', visible: true, width: 'full' },
    { id: 'chart', visible: true, width: 'half' },
    { id: 'actions', visible: true, width: 'half' },
    { id: 'drivers', visible: true, width: 'half' },
    { id: 'leaks', visible: true, width: 'half' },
    { id: 'heatmap', visible: true, width: 'full' },
    { id: 'briefing', visible: true, width: 'full' },
];

export const KPI_TILES: readonly KpiLayout[] = [
    { id: 'revenue', visible: true },
    { id: 'units', visible: true },
    { id: 'leads', visible: true },
    { id: 'conversion', visible: true },
    { id: 'avgDays', visible: true },
    { id: 'atRisk', visible: true },
];

/**
 * The saved order, kept for the items that still exist; anything new goes at the end, visible, so
 * a release that adds a widget never needs a settings migration. Saved ids nobody knows are dropped.
 */
export function reconcile<T extends { id: string }>(saved: readonly T[], known: readonly T[]): T[] {
    const byId = new Map(known.map((k) => [k.id, k]));
    const kept = saved.filter((s) => byId.has(s.id));
    const have = new Set(kept.map((s) => s.id));
    return [...kept, ...known.filter((k) => !have.has(k.id))];
}

export function useDashboardLayout(extraWidgets: readonly WidgetLayout[] = []): {
    widgets: WidgetLayout[];
    kpis: KpiLayout[];
} {
    const saved = useSettings().data?.dashboard;
    return {
        widgets: reconcile(saved?.widgets ?? [], [...OVERVIEW_WIDGETS, ...extraWidgets]),
        kpis: reconcile(saved?.kpis ?? [], KPI_TILES),
    };
}
