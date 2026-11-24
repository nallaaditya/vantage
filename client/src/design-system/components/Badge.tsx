import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Health } from '@/shared/api/types';
import { useStatusLabel } from '@/shared/settings/rules';

export type Tone = 'good' | 'warn' | 'bad' | 'info' | 'accent' | 'neutral';

const TONE: Record<Tone, string> = {
    good: 'bg-good-soft text-good',
    warn: 'bg-warn-soft text-warn',
    bad: 'bg-bad-soft text-bad',
    info: 'bg-info-soft text-info',
    accent: 'bg-accent-soft text-accent',
    neutral: 'bg-surface-2 text-muted',
};

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
    return (
        <span
            className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${TONE[tone]}`}
        >
            {children}
        </span>
    );
}

/** On track / Watch / Act now. Color is never the only signal: the label always shows. */
export function HealthBadge({ status }: { status: Health }) {
    const { t } = useTranslation();
    const custom = useStatusLabel(status);
    return <Badge tone={status}>{custom ?? t(`health.${status}`)}</Badge>;
}
