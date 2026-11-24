import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

interface EmptyStateProps {
    icon: LucideIcon;
    title: string;
    hint?: string;
    action?: ReactNode;
}

/** Shown when a screen has nothing to display. Always names one next step. */
export function EmptyState({ icon: Icon, title, hint, action }: EmptyStateProps) {
    return (
        <div className="mx-auto flex max-w-sm flex-col items-center gap-3 py-16 text-center">
            <div className="grid h-12 w-12 place-items-center rounded-lg bg-accent-soft text-accent">
                <Icon size={22} aria-hidden />
            </div>
            <h2 className="text-md font-semibold">{title}</h2>
            {hint && <p className="text-muted">{hint}</p>}
            {action}
        </div>
    );
}
