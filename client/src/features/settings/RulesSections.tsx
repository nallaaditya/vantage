import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/design-system/components/Badge';
import { Button } from '@/design-system/components/Button';
import { Select } from '@/design-system/components/Select';
import { useResetSetting, useUpdateSettings } from '@/shared/api/hooks';
import type { Settings } from '@/shared/api/types';
import { Section, inputClass } from './SettingsSection';

const HEX = /^#[0-9a-fA-F]{6}$/;

function Field({
    label,
    value,
    onChange,
    suffix,
}: {
    label: string;
    value: string;
    onChange: (v: string) => void;
    suffix?: string;
}) {
    return (
        <label className="flex flex-col gap-1 text-xs font-medium text-muted">
            {label}
            <span className="flex items-center gap-2">
                <input
                    type="number"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    className={inputClass}
                />
                {suffix && <span className="text-sm text-muted">{suffix}</span>}
            </span>
        </label>
    );
}

/** Percent fields are shown as whole numbers and stored as shares (90 -> 0.9). */
const toPct = (v: number) => String(Math.round(v * 1000) / 10);
const fromPct = (s: string) => Number(s) / 100;

export function RulesSection({ settings }: { settings: Settings }) {
    const { t } = useTranslation();
    const update = useUpdateSettings();
    const reset = useResetSetting();
    const r = settings.rules;
    const [f, setF] = useState({
        mode: r.healthMode as string,
        good: toPct(r.health.good),
        warn: toPct(r.health.warn),
        lagging: toPct(r.laggingRatio),
        minBranch: String(r.minLeadsBranch),
        minRep: String(r.minLeadsRep),
        high: String(r.severity.high),
        medium: String(r.severity.medium),
        delay: toPct(r.highDelayShare),
        staleWarn: toPct(r.staleShare.warn),
        staleBad: toPct(r.staleShare.bad),
        topN: String(r.topN),
        bottomN: String(r.bottomN),
        reasons: r.fixableLossReasons.join('\n'),
    });
    const [rec, setRec] = useState(
        Object.fromEntries(
            Object.entries(r.recoveryRates).map(([k, v]) => [k, toPct(v)]),
        ) as Record<keyof Settings['rules']['recoveryRates'], string>,
    );
    const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });

    const next: Settings['rules'] = {
        health: { good: fromPct(f.good), warn: fromPct(f.warn) },
        healthMode: f.mode === 'relative' ? 'relative' : 'target',
        laggingRatio: fromPct(f.lagging),
        minLeadsBranch: Number(f.minBranch),
        minLeadsRep: Number(f.minRep),
        severity: { high: Number(f.high), medium: Number(f.medium) },
        highDelayShare: fromPct(f.delay),
        staleShare: { warn: fromPct(f.staleWarn), bad: fromPct(f.staleBad) },
        topN: Number(f.topN),
        bottomN: Number(f.bottomN),
        recoveryRates: Object.fromEntries(
            Object.entries(rec).map(([k, v]) => [k, fromPct(v)]),
        ) as Settings['rules']['recoveryRates'],
        fixableLossReasons: f.reasons
            .split('\n')
            .map((x) => x.trim())
            .filter(Boolean),
    };
    const valid =
        next.health.warn >= 0.05 &&
        next.health.warn <= next.health.good &&
        next.health.good <= 2 &&
        next.laggingRatio >= 0.1 &&
        next.laggingRatio <= 1 &&
        Number.isInteger(next.minLeadsBranch) &&
        next.minLeadsBranch >= 1 &&
        Number.isInteger(next.minLeadsRep) &&
        next.minLeadsRep >= 1 &&
        next.severity.medium > 0 &&
        next.severity.medium <= next.severity.high &&
        next.highDelayShare >= 0.05 &&
        next.highDelayShare <= 1 &&
        next.staleShare.warn >= 0.01 &&
        next.staleShare.warn <= next.staleShare.bad &&
        next.staleShare.bad <= 1 &&
        Number.isInteger(next.topN) &&
        next.topN >= 1 &&
        next.topN <= 10 &&
        Number.isInteger(next.bottomN) &&
        next.bottomN >= 1 &&
        next.bottomN <= 10 &&
        Object.values(next.recoveryRates).every((v) => v >= 0 && v <= 1);
    const dirty = JSON.stringify(next) !== JSON.stringify(r);

    return (
        <Section title={t('settings.rules.title')} hint={t('settings.rules.hint')} scope="account">
            <Select
                label={t('settings.rules.mode')}
                value={f.mode}
                options={[
                    { value: 'target', label: t('settings.rules.modeTarget') },
                    { value: 'relative', label: t('settings.rules.modeRelative') },
                ]}
                onChange={set('mode')}
            />
            <div className="flex flex-wrap gap-4">
                <Field
                    label={t('settings.rules.good')}
                    value={f.good}
                    onChange={set('good')}
                    suffix="%"
                />
                <Field
                    label={t('settings.rules.warn')}
                    value={f.warn}
                    onChange={set('warn')}
                    suffix="%"
                />
                <Field
                    label={t('settings.rules.lagging')}
                    value={f.lagging}
                    onChange={set('lagging')}
                    suffix="%"
                />
                <Field
                    label={t('settings.rules.minBranch')}
                    value={f.minBranch}
                    onChange={set('minBranch')}
                />
                <Field
                    label={t('settings.rules.minRep')}
                    value={f.minRep}
                    onChange={set('minRep')}
                />
                <Field
                    label={t('settings.rules.high')}
                    value={f.high}
                    onChange={set('high')}
                    suffix="₹"
                />
                <Field
                    label={t('settings.rules.medium')}
                    value={f.medium}
                    onChange={set('medium')}
                    suffix="₹"
                />
                <Field
                    label={t('settings.rules.delay')}
                    value={f.delay}
                    onChange={set('delay')}
                    suffix="%"
                />
                <Field label={t('settings.rules.topN')} value={f.topN} onChange={set('topN')} />
                <Field
                    label={t('settings.rules.bottomN')}
                    value={f.bottomN}
                    onChange={set('bottomN')}
                />
                <Field
                    label={t('settings.rules.staleWarn')}
                    value={f.staleWarn}
                    onChange={set('staleWarn')}
                    suffix="%"
                />
                <Field
                    label={t('settings.rules.staleBad')}
                    value={f.staleBad}
                    onChange={set('staleBad')}
                    suffix="%"
                />
            </div>
            <p className="text-xs font-medium text-muted">{t('settings.rules.recovery')}</p>
            <div className="flex flex-wrap gap-4">
                {(Object.keys(rec) as Array<keyof typeof rec>).map((k) => (
                    <Field
                        key={k}
                        label={t(`insightType.${k}`)}
                        value={rec[k]}
                        onChange={(v) => setRec({ ...rec, [k]: v })}
                        suffix="%"
                    />
                ))}
            </div>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                {t('settings.rules.fixable')}
                <textarea
                    value={f.reasons}
                    rows={3}
                    onChange={(e) => set('reasons')(e.target.value)}
                    className="w-full max-w-md rounded-md border border-line bg-surface p-2 text-sm text-fg"
                />
            </label>
            <div className="flex gap-2">
                <Button
                    variant="primary"
                    disabled={!valid || !dirty}
                    loading={update.isPending}
                    onClick={() => update.mutate({ rules: next })}
                >
                    {t('settings.save')}
                </Button>
                <Button loading={reset.isPending} onClick={() => reset.mutate('rules')}>
                    {t('settings.rules.reset')}
                </Button>
            </div>
        </Section>
    );
}

const STATUSES = ['good', 'warn', 'bad', 'neutral'] as const;

export function AppearanceSection({ settings }: { settings: Settings }) {
    const { t } = useTranslation();
    const update = useUpdateSettings();
    const reset = useResetSetting();
    const a = settings.appearance;
    const [labels, setLabels] = useState({ ...a.labels });
    const [colors, setColors] = useState({ ...a.colors });
    const colorOk = (c: string | null) => c === null || HEX.test(c);
    const valid = Object.values(colors).every(colorOk);
    const dirty = JSON.stringify({ labels, colors }) !== JSON.stringify(a);
    const clean = <T extends Record<string, string | null>>(o: T) =>
        Object.fromEntries(
            Object.entries(o).map(([k, v]) => [k, v && v.trim() ? v.trim() : null]),
        ) as T;

    return (
        <Section
            title={t('settings.statusStyle.title')}
            hint={t('settings.statusStyle.hint')}
            scope="account"
        >
            <div className="flex flex-col gap-3">
                {STATUSES.map((s) => (
                    <div key={s} className="flex flex-wrap items-center gap-3">
                        <span className="w-24">
                            <Badge tone={s}>{labels[s] || t(`health.${s}`)}</Badge>
                        </span>
                        <input
                            aria-label={`${t('settings.statusStyle.name')}: ${t(`health.${s}`)}`}
                            value={labels[s] ?? ''}
                            maxLength={24}
                            placeholder={t(`health.${s}`)}
                            onChange={(e) => setLabels({ ...labels, [s]: e.target.value })}
                            className={`${inputClass} w-44`}
                        />
                        {s !== 'neutral' && (
                            <>
                                <input
                                    type="color"
                                    aria-label={`${t('settings.statusStyle.colour')}: ${t(`health.${s}`)}`}
                                    value={colors[s] ?? '#808080'}
                                    onChange={(e) => setColors({ ...colors, [s]: e.target.value })}
                                    className="h-9 w-12 cursor-pointer rounded-md border border-line bg-surface"
                                />
                                {colors[s] && (
                                    <Button onClick={() => setColors({ ...colors, [s]: null })}>
                                        {t('settings.statusStyle.useTheme')}
                                    </Button>
                                )}
                            </>
                        )}
                    </div>
                ))}
            </div>
            <div className="flex gap-2">
                <Button
                    variant="primary"
                    disabled={!valid || !dirty}
                    loading={update.isPending}
                    onClick={() =>
                        update.mutate({
                            appearance: { labels: clean(labels), colors: clean(colors) },
                        })
                    }
                >
                    {t('settings.save')}
                </Button>
                <Button loading={reset.isPending} onClick={() => reset.mutate('appearance')}>
                    {t('settings.rules.reset')}
                </Button>
            </div>
        </Section>
    );
}
