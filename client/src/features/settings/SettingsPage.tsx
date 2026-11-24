import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { Badge } from '@/design-system/components/Badge';
import { Button } from '@/design-system/components/Button';
import { ErrorState } from '@/design-system/components/ErrorState';
import { Select } from '@/design-system/components/Select';
import { Skeleton } from '@/design-system/components/Skeleton';
import { ThemeSwitch } from '@/design-system/components/ThemeSwitch';
import { CURRENCY_CODES, LANGUAGES, isLanguage, type CurrencyCode } from '@/config/languages';
import {
    useRates,
    useReports,
    useResetData,
    useSettings,
    useUpdateSettings,
} from '@/shared/api/hooks';
import type { Settings } from '@/shared/api/types';
import { formatDate, formatNumber } from '@/shared/format';
import { AiSection } from './AiSection';
import { DashboardSection } from './DashboardSection';
import { AppearanceSection, RulesSection } from './RulesSections';
import { Section, inputClass } from './SettingsSection';
import { useDeviceSettings } from '@/shared/settings/device-settings';

function CurrencyRate({ settings, code }: { settings: Settings; code: CurrencyCode }) {
    const { t } = useTranslation();
    const rates = useRates();
    const update = useUpdateSettings();
    const live = rates.data?.items.find((i) => i.code === code);
    const manual = settings.currencyOverrides[code];
    const [draft, setDraft] = useState('');
    const value = Number(draft);

    if (code === 'INR') return <p className="text-sm text-muted">{t('settings.currency.base')}</p>;
    // what one unit costs in rupees: the manual rate, or the inverse of the live one
    const rupees = manual ?? (live ? 1 / live.rate : null);

    return (
        <div className="flex flex-col gap-3">
            <p className="text-sm">
                {rupees
                    ? t('settings.currency.rate', { code, rupees: formatNumber(rupees, 2) })
                    : t('settings.currency.noRate')}
                {live && !live.overridden && rates.data?.date && (
                    <span className="text-muted">
                        {' '}
                        · {t('settings.currency.live', { date: formatDate(rates.data.date) })}
                    </span>
                )}
                {manual && <Badge tone="warn">{t('settings.currency.manual')}</Badge>}
            </p>
            <div className="flex flex-wrap items-end gap-2">
                <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                    {t('settings.currency.override', { code })}
                    <input
                        type="number"
                        min="0"
                        step="any"
                        inputMode="decimal"
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        className={inputClass}
                    />
                </label>
                <Button
                    variant="primary"
                    disabled={!(value > 0)}
                    loading={update.isPending}
                    onClick={() =>
                        update.mutate(
                            { currencyOverrides: { ...settings.currencyOverrides, [code]: value } },
                            { onSuccess: () => setDraft('') },
                        )
                    }
                >
                    {t('settings.save')}
                </Button>
                {manual && (
                    <Button
                        onClick={() => {
                            const rest = { ...settings.currencyOverrides };
                            delete rest[code];
                            update.mutate({ currencyOverrides: rest });
                        }}
                    >
                        {t('settings.currency.useLive')}
                    </Button>
                )}
            </div>
        </div>
    );
}

function AnalysisSection({ settings }: { settings: Settings }) {
    const { t } = useTranslation();
    const update = useUpdateSettings();
    const [days, setDays] = useState(String(settings.staleDays));
    const [asOf, setAsOf] = useState(settings.asOf ?? '');
    const daysValid = Number.isInteger(Number(days)) && Number(days) >= 1 && Number(days) <= 90;
    const dirty = Number(days) !== settings.staleDays || (asOf || null) !== settings.asOf;

    return (
        <Section
            title={t('settings.analysis.title')}
            hint={t('settings.analysis.hint')}
            scope="account"
        >
            <div className="flex flex-wrap items-end gap-4">
                <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                    {t('settings.analysis.staleDays')}
                    <input
                        type="number"
                        min={1}
                        max={90}
                        value={days}
                        onChange={(e) => setDays(e.target.value)}
                        className={inputClass}
                    />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                    {t('settings.analysis.asOf')}
                    <input
                        type="date"
                        value={asOf}
                        onChange={(e) => setAsOf(e.target.value)}
                        className={inputClass}
                    />
                </label>
                <Button
                    variant="primary"
                    disabled={!daysValid || !dirty}
                    loading={update.isPending}
                    onClick={() => update.mutate({ staleDays: Number(days), asOf: asOf || null })}
                >
                    {t('settings.save')}
                </Button>
            </div>
            <p className="text-sm text-muted">{t('settings.analysis.asOfHint')}</p>
        </Section>
    );
}

function DataSection() {
    const { t } = useTranslation();
    const reset = useResetData();
    const [sure, setSure] = useState(false);
    return (
        <Section title={t('settings.data.title')} hint={t('settings.data.hint')} scope="account">
            {sure ? (
                <div className="flex flex-wrap items-center gap-2" role="alert">
                    <span className="text-sm text-bad">{t('settings.data.confirm')}</span>
                    <Button
                        variant="primary"
                        loading={reset.isPending}
                        onClick={() => reset.mutate(undefined, { onSettled: () => setSure(false) })}
                    >
                        {t('settings.data.yes')}
                    </Button>
                    <Button onClick={() => setSure(false)}>{t('settings.data.cancel')}</Button>
                </div>
            ) : (
                <div>
                    <Button onClick={() => setSure(true)}>{t('settings.data.reset')}</Button>
                </div>
            )}
        </Section>
    );
}

const GROUPS = ['general', 'analysis', 'statuses', 'layout', 'ai', 'data'] as const;
type Group = (typeof GROUPS)[number];

export function SettingsPage() {
    const { t } = useTranslation();
    const settings = useSettings();
    const device = useDeviceSettings();
    const { hash } = useLocation();
    const navigate = useNavigate();
    const requested = hash.replace('#', '');
    const group: Group = (GROUPS as readonly string[]).includes(requested)
        ? (requested as Group)
        : 'general';

    return (
        <div className="flex flex-col gap-4">
            <div>
                <h1 className="text-xl font-semibold">{t('settings.title')}</h1>
                <p className="text-muted">{t('settings.subtitle')}</p>
            </div>

            <div className="grid gap-4 lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start">
                <nav
                    aria-label={t('settings.groups')}
                    className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 lg:sticky lg:top-0 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0"
                >
                    {GROUPS.map((g) => (
                        <button
                            key={g}
                            type="button"
                            aria-current={g === group ? 'page' : undefined}
                            onClick={() => navigate({ hash: g }, { replace: true })}
                            className={`shrink-0 whitespace-nowrap rounded-md px-3 py-2 text-left text-sm transition-colors ${
                                g === group
                                    ? 'bg-accent-soft font-medium text-accent'
                                    : 'text-muted hover:bg-surface-2 hover:text-fg'
                            }`}
                        >
                            {t(`settings.groupNames.${g}`)}
                        </button>
                    ))}
                </nav>

                <div className="flex min-w-0 max-w-3xl flex-col gap-4">
                    {group === 'general' && (
                        <>
                            <Section
                                title={t('settings.appearance.title')}
                                hint={t('settings.appearance.hint')}
                                scope="device"
                            >
                                <div className="flex flex-wrap items-end gap-6">
                                    <div className="flex flex-col gap-1">
                                        <span className="text-xs font-medium text-muted">
                                            {t('theme.label')}
                                        </span>
                                        <ThemeSwitch />
                                    </div>
                                    <Select
                                        label={t('settings.appearance.language')}
                                        value={device.language}
                                        options={LANGUAGES.map((l) => ({
                                            value: l.code,
                                            label: l.label,
                                        }))}
                                        onChange={(v) => isLanguage(v) && device.setLanguage(v)}
                                    />
                                </div>
                            </Section>
                            <Section
                                title={t('settings.currency.title')}
                                hint={t('settings.currency.hint')}
                                scope="device"
                            >
                                <Select
                                    label={t('settings.currency.show')}
                                    value={device.currency}
                                    options={CURRENCY_CODES.map((c) => ({
                                        value: c,
                                        label: `${c} · ${t(`settings.currency.names.${c}`)}`,
                                    }))}
                                    onChange={(v) => device.setCurrency(v as CurrencyCode)}
                                />
                                {settings.data && (
                                    <CurrencyRate settings={settings.data} code={device.currency} />
                                )}
                            </Section>
                        </>
                    )}

                    {group === 'data' && <DataSection />}

                    {group !== 'general' &&
                        group !== 'data' &&
                        (settings.isError ? (
                            <ErrorState error={settings.error} onRetry={() => settings.refetch()} />
                        ) : !settings.data ? (
                            <Skeleton className="h-64 w-full" />
                        ) : (
                            <>
                                {group === 'analysis' && (
                                    <>
                                        <AnalysisSection
                                            key={`${settings.data.staleDays}-${settings.data.asOf}`}
                                            settings={settings.data}
                                        />
                                        <RulesSection
                                            key={JSON.stringify(settings.data.rules)}
                                            settings={settings.data}
                                        />
                                    </>
                                )}
                                {group === 'statuses' && (
                                    <AppearanceSection
                                        key={JSON.stringify(settings.data.appearance)}
                                        settings={settings.data}
                                    />
                                )}
                                {group === 'layout' && (
                                    <DashboardSettings settings={settings.data} />
                                )}
                                {group === 'ai' && (
                                    <AiSection
                                        key={JSON.stringify(settings.data.ai)}
                                        settings={settings.data}
                                    />
                                )}
                            </>
                        ))}
                </div>
            </div>
        </div>
    );
}

/** The layout section, aware of the reports that are set to show on the dashboard. */
function DashboardSettings({ settings }: { settings: Settings }) {
    const pinned = useReports().data?.items.filter((r) => r.showOnDashboard) ?? [];
    const extra = pinned.map((r) => ({
        id: `report:${r.id}`,
        visible: true,
        width: 'half' as const,
    }));
    return (
        <DashboardSection
            key={JSON.stringify(settings.dashboard) + pinned.map((r) => r.id).join()}
            settings={settings}
            extraWidgets={extra}
            widgetLabel={(id) => pinned.find((r) => `report:${r.id}` === id)?.name ?? null}
        />
    );
}
