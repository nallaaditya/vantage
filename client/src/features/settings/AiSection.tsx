import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/design-system/components/Button';
import { useResetSetting, useUpdateSettings } from '@/shared/api/hooks';
import type { Settings } from '@/shared/api/types';
import { Section, inputClass } from './SettingsSection';

const area = 'w-full max-w-2xl rounded-md border border-line bg-surface p-2 text-sm text-fg';

/** How the AI writes: length, what a summary asks for, and any house style. Accuracy rules cannot be changed here. */
export function AiSection({ settings }: { settings: Settings }) {
    const { t } = useTranslation();
    const update = useUpdateSettings();
    const reset = useResetSetting();
    const ai = settings.ai;
    const [words, setWords] = useState(String(ai.maxWords));
    const [briefing, setBriefing] = useState(ai.briefingPrompt);
    const [extra, setExtra] = useState(ai.extraInstructions);

    const next = {
        maxWords: Number(words),
        briefingPrompt: briefing.trim(),
        extraInstructions: extra.trim(),
    };
    const valid =
        Number.isInteger(next.maxWords) &&
        next.maxWords >= 100 &&
        next.maxWords <= 1500 &&
        next.briefingPrompt.length >= 10;
    const dirty = JSON.stringify(next) !== JSON.stringify(ai);

    return (
        <Section title={t('settings.ai.title')} hint={t('settings.ai.hint')} scope="account">
            <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                {t('settings.ai.maxWords')}
                <input
                    type="number"
                    min={100}
                    max={1500}
                    value={words}
                    onChange={(e) => setWords(e.target.value)}
                    className={inputClass}
                />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                {t('settings.ai.briefing')}
                <textarea
                    value={briefing}
                    rows={3}
                    maxLength={600}
                    onChange={(e) => setBriefing(e.target.value)}
                    className={area}
                />
                <span className="font-normal">{t('settings.ai.briefingHint')}</span>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                {t('settings.ai.extra')}
                <textarea
                    value={extra}
                    rows={4}
                    maxLength={1500}
                    onChange={(e) => setExtra(e.target.value)}
                    className={area}
                />
                <span className="font-normal">{t('settings.ai.extraHint')}</span>
            </label>
            <div className="flex gap-2">
                <Button
                    variant="primary"
                    disabled={!valid || !dirty}
                    loading={update.isPending}
                    onClick={() => update.mutate({ ai: next })}
                >
                    {t('settings.save')}
                </Button>
                <Button loading={reset.isPending} onClick={() => reset.mutate('ai')}>
                    {t('settings.rules.reset')}
                </Button>
            </div>
        </Section>
    );
}
