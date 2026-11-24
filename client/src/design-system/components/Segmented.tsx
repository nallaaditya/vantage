import type { Option } from './Select';

interface SegmentedProps {
    label: string;
    options: readonly Option[];
    value: string;
    onChange: (value: string) => void;
}

/** A small set of mutually exclusive choices shown side by side (time presets). */
export function Segmented({ label, options, value, onChange }: SegmentedProps) {
    return (
        <div role="radiogroup" aria-label={label} className="flex flex-col gap-1">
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
                            className={`h-8 whitespace-nowrap rounded-sm px-3 text-sm transition-colors ${
                                selected
                                    ? 'bg-accent-soft font-medium text-accent'
                                    : 'text-muted hover:text-fg'
                            }`}
                        >
                            {o.label}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
