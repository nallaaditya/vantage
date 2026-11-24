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
        <div className="flex flex-col gap-4">
            <div>
                <h1 className="text-xl font-semibold">{t('ai.title')}</h1>
                <p className="text-muted">{t('ai.subtitle')}</p>
            </div>

            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
                <section className="flex min-h-[26rem] flex-col rounded-md border border-line bg-surface xl:h-[calc(100dvh-12rem)]">
                    <ul
                        className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4"
                        aria-live="polite"
                    >
                        {messages.length === 0 && !ask.isPending && (
                            <li className="m-auto flex max-w-md flex-col items-center gap-2 py-8 text-center">
                                <div className="grid h-12 w-12 place-items-center rounded-lg bg-accent-soft text-accent">
                                    <Bot size={22} aria-hidden />
                                </div>
                                <p className="text-muted">{t('ai.empty')}</p>
                            </li>
                        )}
                        {messages.map((m) => (
                            <li
                                key={m.id}
                                className={m.role === 'user' ? 'flex justify-end' : 'flex'}
                            >
                                <div
                                    className={`flex flex-col gap-2 rounded-md border border-line p-4 ${
                                        m.role === 'user'
                                            ? 'max-w-[85%] bg-accent-soft'
                                            : 'w-full bg-surface'
                                    }`}
                                >
                                    {m.role === 'user' ? (
                                        <p>{m.text}</p>
                                    ) : (
                                        <RichText text={m.text} />
                                    )}
                                    {m.answer && <AnswerNote answer={m.answer} />}
                                </div>
                            </li>
                        ))}
                        {ask.isPending && (
                            <li role="status" aria-label={t('ai.thinking')}>
                                <div className="flex w-full flex-col gap-2 rounded-md border border-line p-4">
                                    <Skeleton className="h-4 w-2/3" />
                                    <Skeleton className="h-4 w-1/2" />
                                    <Skeleton className="h-4 w-3/5" />
                                </div>
                            </li>
                        )}
                        <div ref={end} />
                    </ul>

                    <form onSubmit={onSubmit} className="flex gap-2 border-t border-line p-3">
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
                </section>

                <aside className="order-first flex flex-col gap-4 xl:order-last">
                    <Card className="flex flex-col gap-2">
                        <p className="text-sm font-semibold">{t('ai.try')}</p>
                        <div className="flex flex-col gap-2">
                            {SUGGESTIONS.map((s) => (
                                <button
                                    key={s}
                                    type="button"
                                    disabled={ask.isPending}
                                    onClick={() => send(t(`ai.suggest.${s}`))}
                                    className="flex items-start gap-2 rounded-md border border-line bg-surface px-3 py-2 text-left text-sm hover:bg-surface-2 disabled:opacity-50"
                                >
                                    <Sparkles
                                        size={14}
                                        aria-hidden
                                        className="mt-0.5 shrink-0 text-accent"
                                    />
                                    {t(`ai.suggest.${s}`)}
                                </button>
                            ))}
                        </div>
                    </Card>
                    <p className="text-xs text-muted">{t('ai.disclaimer')}</p>
                </aside>
            </div>
        </div>
    );
}
