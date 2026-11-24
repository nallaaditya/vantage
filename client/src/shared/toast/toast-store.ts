import { create } from 'zustand';

export type ToastTone = 'success' | 'error' | 'info';

export interface Toast {
    id: number;
    tone: ToastTone;
    /** i18n key; the host translates it in the active language */
    messageKey: string;
    params?: Record<string, string | number>;
    /** Support reference shown on errors */
    requestId?: string;
}

interface ToastState {
    toasts: Toast[];
    push: (t: Omit<Toast, 'id'>) => void;
    dismiss: (id: number) => void;
}

let next = 1;
const MAX_VISIBLE = 4;

export const useToastStore = create<ToastState>((set) => ({
    toasts: [],
    push: (t) => set((s) => ({ toasts: [...s.toasts, { ...t, id: next++ }].slice(-MAX_VISIBLE) })),
    dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
