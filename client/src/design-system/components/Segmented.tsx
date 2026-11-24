import type { LucideIcon } from 'lucide-react';
import type { Option } from './Select';

export interface SegmentedOption extends Option {
    icon?: LucideIcon;
}

interface SegmentedProps {
    label: string;
    options: readonly SegmentedOption[];
    value: string;
    onChange: (value: string) => void;
}

/** A small set of mutually exclusive choices shown side by side (time presets). */
export function Segmented({ label, options, value, onChange }: SegmentedProps) {
    return (
        <div role="radiogroup" aria-label={label} className="flex w-fit max-w-full flex-col gap-1">
            <span className="text-xs font-medium text-muted">{label}</span>
            <div className="inline-flex rounded-md border border-line bg-surface p-0.5">
                {options.map((o) => {
                    const selected = o.value === value;
                    return (
                        <button
                            key={o.value}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => onChange(o.value)}
                            className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-sm px-3 text-sm transition-colors ${
                                selected
                                    ? 'bg-accent-soft font-medium text-accent'
                                    : 'text-muted hover:text-fg'
                            }`}
                        >
                            {o.icon && <o.icon size={14} aria-hidden />}
                            {o.label}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
