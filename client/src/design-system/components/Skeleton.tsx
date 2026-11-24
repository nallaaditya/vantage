/** Placeholder block shown while data loads. Size it to match the content it stands in for. */
export function Skeleton({ className = '' }: { className?: string }) {
    return <div aria-hidden className={`animate-pulse rounded-md bg-surface-2 ${className}`} />;
}
