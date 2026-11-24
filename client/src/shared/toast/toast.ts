import { ApiError } from '../api/client';
import { useToastStore, type Toast } from './toast-store';

const push = (t: Omit<Toast, 'id'>) => useToastStore.getState().push(t);

/** The one way screens tell the user something happened. Messages are i18n keys, never raw text. */
export const toast = {
    success: (messageKey: string, params?: Toast['params']) =>
        push({ tone: 'success', messageKey, params }),
    info: (messageKey: string, params?: Toast['params']) =>
        push({ tone: 'info', messageKey, params }),
    /** Accepts anything thrown: API errors show their own translated message, the rest a generic one. */
    error: (err: unknown) => {
        const api = err instanceof ApiError ? err : null;
        push({
            tone: 'error',
            messageKey: api?.messageKey ?? 'errors.INTERNAL_ERROR',
            requestId: api?.requestId,
        });
    },
};
