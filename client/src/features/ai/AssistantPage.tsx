import { Bot, Send, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/design-system/components/Button';
import { Card } from '@/design-system/components/Card';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { Skeleton } from '@/design-system/components/Skeleton';
import { useAiStatus, useAsk } from '@/shared/api/hooks';
import type { AiAnswer } from '@/shared/api/types';
import { AnswerNote } from './AnswerNote';
import { RichText } from './RichText';
import { useAiLanguage } from './useAiLanguage';

interface Message {
    id: number;
    role: 'user' | 'assistant';
    text: string;
    answer?: AiAnswer;
}

const SUGGESTIONS = ['worst', 'fixable', 'cold', 'source'] as const;
const HISTORY_TURNS = 6;

/** Ask the data a question in plain words. Answers come only from the figures the dashboard computes. */
export function AssistantPage() {
    const { t } = useTranslation();
    const language = useAiLanguage();
    const status = useAiStatus();
    const ask = useAsk();
    const [messages, setMessages] = useState<Message[]>([]);
    const [draft, setDraft] = useState('');
    const end = useRef<HTMLDivElement>(null);

    useEffect(() => {
        end.current?.scrollIntoView?.({ block: 'end' });
    }, [messages.length, ask.isPending]);

    if (status.isError) return <ErrorState error={status.error} onRetry={() => status.refetch()} />;
    if (!status.data) return <Skeleton className="h-64 w-full" />;
    if (!status.data.configured) {
        return (
            <div className="flex flex-col gap-4">
                <h1 className="text-xl font-semibold">{t('ai.title')}</h1>
                <EmptyState icon={Bot} title={t('ai.off.title')} hint={t('ai.off.hint')} />
            </div>
        );
    }

    function send(question: string) {
        const text = question.trim();
        if (!text || ask.isPending) return;
        const history = messages.slice(-HISTORY_TURNS).map((m) => ({ role: m.role, text: m.text }));
        setMessages((m) => [...m, { id: m.length, role: 'user', text }]);
        setDraft('');
        ask.mutate(
            { question: text, history, language },
            {
                onSuccess: (answer) =>
                    setMessages((m) => [
                        ...m,
                        { id: m.length, role: 'assistant', text: answer.text, answer },
                    ]),
            },
        );
    }

    const onSubmit = (e: FormEvent) => {
        e.preventDefault();
        send(draft);
    };

    return (
        <div className="flex max-w-3xl flex-col gap-4">
            <div>
                <h1 className="text-xl font-semibold">{t('ai.title')}</h1>
                <p className="text-muted">{t('ai.subtitle')}</p>
            </div>

            {messages.length === 0 && (
                <div className="flex flex-col gap-2">
                    <p className="text-sm font-medium text-muted">{t('ai.try')}</p>
                    <div className="flex flex-wrap gap-2">
                        {SUGGESTIONS.map((s) => (
                            <Button key={s} onClick={() => send(t(`ai.suggest.${s}`))}>
                                <Sparkles size={14} aria-hidden />
                                {t(`ai.suggest.${s}`)}
                            </Button>
                        ))}
                    </div>
                </div>
            )}

            <ul className="flex flex-col gap-3" aria-live="polite">
                {messages.map((m) => (
                    <li key={m.id} className={m.role === 'user' ? 'flex justify-end' : ''}>
                        <Card
                            className={`flex max-w-[90%] flex-col gap-2 ${m.role === 'user' ? 'bg-accent-soft' : ''}`}
                        >
                            {m.role === 'user' ? <p>{m.text}</p> : <RichText text={m.text} />}
                            {m.answer && <AnswerNote answer={m.answer} />}
                        </Card>
                    </li>
                ))}
                {ask.isPending && (
                    <li role="status" aria-label={t('ai.thinking')}>
                        <Card className="flex max-w-[90%] flex-col gap-2">
                            <Skeleton className="h-4 w-64" />
                            <Skeleton className="h-4 w-48" />
                        </Card>
                    </li>
                )}
            </ul>
            <div ref={end} />

            <form onSubmit={onSubmit} className="sticky bottom-0 flex gap-2 bg-bg pb-2 pt-1">
                <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    maxLength={500}
                    placeholder={t('ai.placeholder')}
                    aria-label={t('ai.placeholder')}
                    className="h-10 min-w-0 flex-1 rounded-md border border-line bg-surface px-3 text-fg"
                />
                <Button
                    type="submit"
                    variant="primary"
                    className="h-10"
                    disabled={!draft.trim()}
                    loading={ask.isPending}
                    aria-label={t('ai.send')}
                >
                    <Send size={16} aria-hidden />
                    <span className="hidden sm:inline">{t('ai.send')}</span>
                </Button>
            </form>
            <p className="text-xs text-muted">{t('ai.disclaimer')}</p>
        </div>
    );
}
