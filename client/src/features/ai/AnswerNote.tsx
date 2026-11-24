import { AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { AiAnswer } from '@/shared/api/types';
import { formatDate } from '@/shared/format';

/** Where an answer came from, and a warning when some of its figures are not in the data. */
export function AnswerNote({ answer }: { answer: AiAnswer }) {
    const { t } = useTranslation();
    return (
        <div className="flex flex-col gap-1 text-xs text-muted">
            {answer.unverified.length > 0 && (
                <p role="alert" className="flex items-start gap-1.5 text-warn">
                    <AlertTriangle size={14} aria-hidden className="mt-0.5 shrink-0" />
                    {t('ai.unverified', { figures: answer.unverified.join(', ') })}
                </p>
            )}
            <p>
                {t('ai.basis', {
                    provider: answer.provider,
                    date: formatDate(answer.asOf),
                })}
            </p>
        </div>
    );
}
