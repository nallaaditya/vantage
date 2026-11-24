import { useEffect } from 'react';
import { useSettings } from '@/shared/api/hooks';
import type { Settings } from '@/shared/api/types';

export type Rules = Settings['rules'];
export type Appearance = Settings['appearance'];

/** Only used until settings arrive; the server holds the real defaults (settings.registry.ts). */
const LOADING_RULES: Rules = {
    health: { good: 0.9, warn: 0.6 },
    healthMode: 'target',
    laggingRatio: 0.5,
    minLeadsBranch: 20,
    minLeadsRep: 8,
    severity: { high: 10_000_000, medium: 3_000_000 },
    highDelayShare: 0.4,
    topN: 3,
    bottomN: 3,
    staleShare: { warn: 0.25, bad: 0.5 },
    recoveryRates: {
        stale_leads: 0.3,
        overdue_deals: 0.5,
        lagging_branch: 0.25,
        lagging_rep: 0.25,
        fixable_losses: 0.2,
        delivery_delays: 0.1,
        behind_target: 0,
    },
    fixableLossReasons: [],
};

export const useRules = (): Rules => useSettings().data?.rules ?? LOADING_RULES;

/** Custom name for a status, or null to use the translated default. */
export function useStatusLabel(status: 'good' | 'warn' | 'bad' | 'neutral'): string | null {
    return useSettings().data?.appearance.labels[status] ?? null;
}

const SOFT = (c: string) => `color-mix(in srgb, ${c} 16%, var(--surface))`;

/** Applies the account's status colours over the theme. Empty colours leave the theme alone. */
export function useApplyAppearance() {
    const colors = useSettings().data?.appearance.colors;
    useEffect(() => {
        const root = document.documentElement.style;
        for (const key of ['good', 'warn', 'bad'] as const) {
            const c = colors?.[key];
            if (c) {
                root.setProperty(`--${key}`, c);
                root.setProperty(`--${key}-soft`, SOFT(c));
            } else {
                root.removeProperty(`--${key}`);
                root.removeProperty(`--${key}-soft`);
            }
        }
    }, [colors]);
}
