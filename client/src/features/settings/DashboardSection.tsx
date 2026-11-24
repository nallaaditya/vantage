import { ArrowDown, ArrowUp } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/design-system/components/Button';
import { useResetSetting, useUpdateSettings } from '@/shared/api/hooks';
import type { Settings } from '@/shared/api/types';
import {
    KPI_TILES,
    OVERVIEW_WIDGETS,
    reconcile,
    type KpiLayout,
    type WidgetLayout,
} from '@/shared/settings/layout';
import { Section } from './SettingsSection';

function move<T>(list: T[], index: number, by: -1 | 1): T[] {
    const to = index + by;
    if (to < 0 || to >= list.length) return list;
    const next = [...list];
    [next[index], next[to]] = [next[to], next[index]];
    return next;
}

function Row({
    label,
    visible,
    onVisible,
    onUp,
    onDown,
    first,
    last,
    children,
}: {
    label: string;
    visible: boolean;
    onVisible: (v: boolean) => void;
    onUp: () => void;
    onDown: () => void;
    first: boolean;
    last: boolean;
    children?: ReactNode;
}) {
    const { t } = useTranslation();
    return (
        <li className="flex flex-wrap items-center gap-3 rounded-md bg-surface-2 px-3 py-2 text-sm">
            <label className="flex min-w-40 flex-1 items-center gap-2">
                <input
                    type="checkbox"
                    checked={visible}
                    onChange={(e) => onVisible(e.target.checked)}
                />
                <span className={visible ? 'font-medium' : 'text-muted line-through'}>{label}</span>
            </label>
            {children}
            <span className="flex gap-1">
                <button
                    type="button"
                    aria-label={`${t('settings.dashboard.up')}: ${label}`}
                    disabled={first}
                    onClick={onUp}
                    className="rounded p-1 text-muted hover:text-fg disabled:opacity-30"
                >
                    <ArrowUp size={16} aria-hidden />
                </button>
                <button
                    type="button"
                    aria-label={`${t('settings.dashboard.down')}: ${label}`}
                    disabled={last}
                    onClick={onDown}
                    className="rounded p-1 text-muted hover:text-fg disabled:opacity-30"
                >
                    <ArrowDown size={16} aria-hidden />
                </button>
            </span>
        </li>
    );
}

/** What the Overview shows and in what order: each card and each headline number can be hidden or moved. */
export function DashboardSection({
    settings,
    extraWidgets = [],
    widgetLabel,
}: {
    settings: Settings;
    /** Widgets that are not built in, such as saved reports */
    extraWidgets?: readonly WidgetLayout[];
    widgetLabel?: (id: string) => string | null;
}) {
    const { t } = useTranslation();
    const update = useUpdateSettings();
    const reset = useResetSetting();
    const known = [...OVERVIEW_WIDGETS, ...extraWidgets];
    const [initial] = useState({
        widgets: reconcile(settings.dashboard.widgets, known),
        kpis: reconcile(settings.dashboard.kpis, KPI_TILES),
    });
    const [widgets, setWidgets] = useState<WidgetLayout[]>(initial.widgets);
    const [kpis, setKpis] = useState<KpiLayout[]>(initial.kpis);
    const dirty = JSON.stringify({ widgets, kpis }) !== JSON.stringify(initial);

    const nameOf = (id: string) => widgetLabel?.(id) ?? t(`dashboard.widget.${id}`);
    const patchWidget = (i: number, p: Partial<WidgetLayout>) =>
        setWidgets(widgets.map((w, j) => (j === i ? { ...w, ...p } : w)));

    return (
        <Section
            title={t('settings.dashboard.title')}
            hint={t('settings.dashboard.hint')}
            scope="account"
        >
            <div className="flex flex-col gap-2">
                <p className="text-xs font-medium text-muted">{t('settings.dashboard.cards')}</p>
                <ul className="flex flex-col gap-1">
                    {widgets.map((w, i) => (
                        <Row
                            key={w.id}
                            label={nameOf(w.id)}
                            visible={w.visible}
                            onVisible={(v) => patchWidget(i, { visible: v })}
                            onUp={() => setWidgets(move(widgets, i, -1))}
                            onDown={() => setWidgets(move(widgets, i, 1))}
                            first={i === 0}
                            last={i === widgets.length - 1}
                        >
                            <select
                                aria-label={`${t('settings.dashboard.width')}: ${nameOf(w.id)}`}
                                value={w.width}
                                onChange={(e) =>
                                    patchWidget(i, {
                                        width: e.target.value as WidgetLayout['width'],
                                    })
                                }
                                className="h-8 rounded-md border border-line bg-surface px-2 text-sm font-normal text-fg"
                            >
                                <option value="half">{t('settings.dashboard.half')}</option>
                                <option value="full">{t('settings.dashboard.full')}</option>
                            </select>
                        </Row>
                    ))}
                </ul>
            </div>
            <div className="flex flex-col gap-2">
                <p className="text-xs font-medium text-muted">{t('settings.dashboard.numbers')}</p>
                <ul className="flex flex-col gap-1">
                    {kpis.map((k, i) => (
                        <Row
                            key={k.id}
                            label={t(`kpi.${k.id}`)}
                            visible={k.visible}
                            onVisible={(v) =>
                                setKpis(kpis.map((x, j) => (j === i ? { ...x, visible: v } : x)))
                            }
                            onUp={() => setKpis(move(kpis, i, -1))}
                            onDown={() => setKpis(move(kpis, i, 1))}
                            first={i === 0}
                            last={i === kpis.length - 1}
                        />
                    ))}
                </ul>
            </div>
            <div className="flex gap-2">
                <Button
                    variant="primary"
                    disabled={!dirty}
                    loading={update.isPending}
                    onClick={() => update.mutate({ dashboard: { widgets, kpis } })}
                >
                    {t('settings.save')}
                </Button>
                <Button loading={reset.isPending} onClick={() => reset.mutate('dashboard')}>
                    {t('settings.rules.reset')}
                </Button>
            </div>
        </Section>
    );
}
