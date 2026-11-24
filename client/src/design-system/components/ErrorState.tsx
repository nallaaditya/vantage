import { AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '@/shared/api/client';
import { Button } from './Button';

interface ErrorStateProps {
    error: unknown;
    onRetry?: () => void;
}

/** Shows the translated reason, the request id for support, and a retry. Raw server text never appears. */
export function ErrorState({ error, onRetry }: ErrorStateProps) {
    const { t } = useTranslation();
    const api = error instanceof ApiError ? error : null;
    return (
        <div
            role="alert"
            className="mx-auto flex max-w-md flex-col items-center gap-3 py-12 text-center"
        >
            <div className="grid h-12 w-12 place-items-center rounded-lg bg-bad-soft text-bad">
                <AlertTriangle size={22} aria-hidden />
            </div>
            <h2 className="text-md font-semibold">{t('state.errorTitle')}</h2>
            <p className="text-muted">{t(api?.messageKey ?? 'errors.INTERNAL_ERROR')}</p>
            {api?.requestId && (
                <p className="font-mono text-xs text-muted">
                    {t('state.requestId')}: {api.requestId}
                </p>
            )}
            {onRetry && <Button onClick={onRetry}>{t('state.retry')}</Button>}
        </div>
    );
}
