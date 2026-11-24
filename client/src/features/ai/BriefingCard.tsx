import { RefreshCw, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/design-system/components/Button';
import { Card } from '@/design-system/components/Card';
import { Skeleton } from '@/design-system/components/Skeleton';
import { useAiStatus, useBriefing } from '@/shared/api/hooks';
import { AnswerNote } from './AnswerNote';
import { RichText } from './RichText';
import { useAiLanguage } from './useAiLanguage';

interface BriefingCardProps {
    branchId?: string;
    repId?: string;
}

/**
 * A short written summary of the group, a branch or a rep. Written on request from the same figures shown
 * on the page. Nothing is shown at all until the server has an AI key, so the dashboard never has a dead button.
 */
export function BriefingCard({ branchId, repId }: BriefingCardProps) {
    const { t } = useTranslation();
    const language = useAiLanguage();
    const status = useAiStatus();
    const briefing = useBriefing();

    if (!status.data?.configured) return null;
    const generate = () => briefing.mutate({ branchId, repId, language });

    return (
        <Card className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-md font-semibold">
                    <Sparkles size={16} aria-hidden className="text-accent" />
                    {t('ai.briefing.title')}
                </h2>
                {briefing.data && (
                    <Button variant="ghost" loading={briefing.isPending} onClick={generate}>
                        <RefreshCw size={14} aria-hidden />
                        {t('ai.briefing.again')}
                    </Button>
                )}
            </div>

            {briefing.isPending && !briefing.data ? (
                <div className="flex flex-col gap-2" role="status" aria-label={t('ai.thinking')}>
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-11/12" />
                    <Skeleton className="h-4 w-3/4" />
                </div>
            ) : briefing.data ? (
                <>
                    <RichText text={briefing.data.text} />
                    <AnswerNote answer={briefing.data} />
                </>
            ) : (
                <div className="flex flex-wrap items-center gap-3">
                    <Button variant="primary" onClick={generate}>
                        {t('ai.briefing.generate')}
                    </Button>
                    <p className="text-sm text-muted">{t('ai.briefing.hint')}</p>
                </div>
            )}
        </Card>
    );
}
