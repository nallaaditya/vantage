import type { SelectHTMLAttributes } from 'react';

export interface Option {
    value: string;
    label: string;
}

interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> {
    label: string;
    options: readonly Option[];
    /** Text of the "no filter" choice, whose value is the empty string */
    allLabel?: string;
    onChange: (value: string) => void;
}

/** Native select (keyboard, screen reader and mobile friendly) with the product's look. */
export function Select({ label, options, allLabel, value, onChange, ...rest }: SelectProps) {
    return (
        <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-muted">
            {label}
            <select
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className="h-9 min-w-0 rounded-md border border-line bg-surface px-2 text-sm font-normal text-fg"
                {...rest}
            >
                {allLabel !== undefined && <option value="">{allLabel}</option>}
                {options.map((o) => (
                    <option key={o.value} value={o.value}>
                        {o.label}
                    </option>
                ))}
            </select>
        </label>
    );
}
