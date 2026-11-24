import i18n from '@/i18n';
import { useCurrencyStore } from './currency';

/**
 * Number and date formatting through Intl, following the active language.
 * Money is shown in rupees with lakh / crore units for compactness.
 */
/** English follows Indian conventions (31 Dec 2025, 1,23,456) since the data is in rupees. */
const locale = () => {
    const lng = i18n.language || 'en';
    return lng === 'en' ? 'en-IN' : lng;
};

export function formatNumber(v: number | null | undefined, digits = 0, trim = false): string {
    if (v === null || v === undefined) return '—';
    return new Intl.NumberFormat(locale(), {
        maximumFractionDigits: digits,
        minimumFractionDigits: trim ? 0 : digits,
    }).format(v);
}

/** 0.314 -> "31.4%" */
export function formatPercent(fraction: number | null | undefined, digits = 0): string {
    if (fraction === null || fraction === undefined) return '—';
    return `${formatNumber(fraction * 100, digits)}%`;
}

/** 12.4 -> "+12.4%", -3 -> "-3%" */
export function formatDelta(pct: number | null | undefined): string {
    if (pct === null || pct === undefined) return '—';
    const sign = pct > 0 ? '+' : pct < 0 ? '-' : '';
    return `${sign}${formatNumber(Math.abs(pct), 1)}%`;
}

const CRORE = 10_000_000;
const LAKH = 100_000;

/**
 * Amounts are stored in rupees. In rupees: 38_90_00_000 -> "₹38.9 Cr", 4_50_000 -> "₹4.5 L", 8_500 -> "₹8,500".
 * In another display currency the amount is converted and shown compactly, e.g. "$418.3M".
 */
export function formatMoney(rupees: number | null | undefined): string {
    if (rupees === null || rupees === undefined) return '—';
    const { code, rate } = useCurrencyStore.getState();
    if (code !== 'INR') {
        // English uses US grouping (K, M) for foreign currencies; lakh and crore belong to rupees
        const lng = i18n.language || 'en';
        return new Intl.NumberFormat(lng === 'en' ? 'en-US' : lng, {
            style: 'currency',
            currency: code,
            notation: 'compact',
            maximumFractionDigits: 1,
        }).format(rupees * rate);
    }
    const abs = Math.abs(rupees);
    const sign = rupees < 0 ? '-' : '';
    if (abs >= CRORE)
        return `${sign}₹${formatNumber(abs / CRORE, abs >= 100 * CRORE ? 0 : 1, true)} Cr`;
    if (abs >= LAKH) return `${sign}₹${formatNumber(abs / LAKH, 1, true)} L`;
    return `${sign}₹${formatNumber(abs)}`;
}

export function formatDays(v: number | null | undefined): string {
    if (v === null || v === undefined) return '—';
    return `${formatNumber(v, 1)}`;
}

/** '2025-12-31' -> "31 Dec 2025" */
export function formatDate(iso: string | null | undefined): string {
    if (!iso) return '—';
    return new Intl.DateTimeFormat(locale(), {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
    }).format(new Date(`${iso}T00:00:00Z`));
}

/** '2025-12-01' -> "Dec" (short month for chart axes) */
export function formatMonth(iso: string): string {
    return new Intl.DateTimeFormat(locale(), { month: 'short', timeZone: 'UTC' }).format(
        new Date(`${iso}T00:00:00Z`),
    );
}

/** '2025-12-31' -> "Dec 2025" (a month named with its year, for labels outside a chart) */
export function formatMonthYear(iso: string): string {
    return new Intl.DateTimeFormat(locale(), {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
    }).format(new Date(`${iso}T00:00:00Z`));
}

/** '2025-12-31T10:30:00Z' -> "31 Dec 2025, 4:00 pm" in the viewer's own time zone */
export function formatDateTime(iso: string | null | undefined): string {
    if (!iso) return '—';
    return new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(
        new Date(iso),
    );
}
