const CRORE = 10_000_000;
const LAKH = 100_000;

const num = (v: number, digits: number) =>
    new Intl.NumberFormat('en-IN', { maximumFractionDigits: digits }).format(v);

/** Rupees the way the dashboard writes them: ₹38.9 Cr, ₹4.5 L, ₹8,500. */
export function money(v: number | null | undefined): string | null {
    if (v === null || v === undefined) return null;
    const abs = Math.abs(v);
    const sign = v < 0 ? '-' : '';
    if (abs >= CRORE) return `${sign}₹${num(abs / CRORE, abs >= 100 * CRORE ? 0 : 1)} Cr`;
    if (abs >= LAKH) return `${sign}₹${num(abs / LAKH, 1)} L`;
    return `${sign}₹${num(abs, 0)}`;
}

/** 0.314 -> "31.4%" */
export const percent = (fraction: number | null | undefined, digits = 1): string | null =>
    fraction === null || fraction === undefined ? null : `${num(fraction * 100, digits)}%`;

export const days = (v: number | null | undefined): string | null =>
    v === null || v === undefined ? null : `${num(v, 1)} days`;

/** '2025-12-31' -> "31 Dec 2025" */
export const date = (iso: string): string =>
    new Intl.DateTimeFormat('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
    }).format(new Date(`${iso}T00:00:00Z`));
