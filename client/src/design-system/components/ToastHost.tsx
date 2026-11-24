import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useToastStore, type Toast, type ToastTone } from '@/shared/toast/toast-store';

const ICON = { success: CheckCircle2, error: AlertTriangle, info: Info } as const;
const TONE: Record<ToastTone, string> = {
    success: 'text-good',
    error: 'text-bad',
    info: 'text-info',
};
const LIFETIME_MS: Record<ToastTone, number> = { success: 5000, info: 5000, error: 9000 };

function ToastItem({ toast }: { toast: Toast }) {
    const { t } = useTranslation();
    const dismiss = useToastStore((s) => s.dismiss);
    const Icon = ICON[toast.tone];

    useEffect(() => {
        const timer = setTimeout(() => dismiss(toast.id), LIFETIME_MS[toast.tone]);
        return () => clearTimeout(timer);
    }, [toast.id, toast.tone, dismiss]);

    return (
        <div className="pointer-events-auto flex items-start gap-3 rounded-md border border-line bg-surface p-3 shadow-md">
            <Icon size={18} aria-hidden className={`mt-0.5 shrink-0 ${TONE[toast.tone]}`} />
            <div className="min-w-0 flex-1 text-sm">
                <p>{t(toast.messageKey, toast.params ?? {})}</p>
                {toast.requestId && (
                    <p className="mt-0.5 font-mono text-xs text-muted">
                        {t('state.requestId')}: {toast.requestId}
                    </p>
                )}
            </div>
            <button
                type="button"
                aria-label={t('state.dismiss')}
                onClick={() => dismiss(toast.id)}
                className="shrink-0 text-muted hover:text-fg"
            >
                <X size={16} aria-hidden />
            </button>
        </div>
    );
}

/** Mounted once in the app shell. Sits above the phone tab bar. */
export function ToastHost() {
    const toasts = useToastStore((s) => s.toasts);
    return (
        <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed inset-x-4 bottom-20 z-50 flex flex-col gap-2 md:inset-x-auto md:bottom-6 md:right-6 md:w-96"
        >
            {toasts.map((t) => (
                <ToastItem key={t.id} toast={t} />
            ))}
        </div>
    );
}
