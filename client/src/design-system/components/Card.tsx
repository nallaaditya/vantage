import type { HTMLAttributes, ReactNode } from 'react';

export function Card({ className = '', ...rest }: HTMLAttributes<HTMLDivElement>) {
    return (
        <div
            className={`min-w-0 rounded-md border border-line bg-surface p-4 ${className}`}
            {...rest}
        />
    );
}

interface CardHeaderProps {
    title: ReactNode;
    subtitle?: ReactNode;
    action?: ReactNode;
}

export function CardHeader({ title, subtitle, action }: CardHeaderProps) {
    return (
        <div className="mb-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
                <h2 className="text-md font-semibold">{title}</h2>
                {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
            </div>
            {action}
        </div>
    );
}
