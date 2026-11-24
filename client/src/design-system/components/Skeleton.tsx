import type { HTMLAttributes } from 'react';

/** Placeholder block shown while data loads. Size it to match the content it stands in for. */
export function Skeleton({ className = '', ...rest }: HTMLAttributes<HTMLDivElement>) {
    return (
        <div
            aria-hidden
            className={`animate-pulse rounded-md bg-surface-2 ${className}`}
            {...rest}
        />
    );
}
