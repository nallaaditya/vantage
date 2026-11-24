/** Date helpers on plain 'YYYY-MM-DD' strings, computed in UTC so results never depend on server time zone. */

export interface DateRange {
    from: string;
    to: string;
}

const DAY_MS = 86_400_000;

const toMs = (d: string): number => Date.parse(`${d}T00:00:00Z`);
const toStr = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

export function addDays(d: string, n: number): string {
    return toStr(toMs(d) + n * DAY_MS);
}

/** Days from a to b (b - a). */
export function diffDays(a: string, b: string): number {
    return Math.round((toMs(b) - toMs(a)) / DAY_MS);
}

/** Number of days in a range, counting both ends. */
export function rangeDays(r: DateRange): number {
    return diffDays(r.from, r.to) + 1;
}

/** The range of equal length that ends the day before `r` starts. */
export function previousRange(r: DateRange): DateRange {
    const len = rangeDays(r);
    const to = addDays(r.from, -1);
    return { from: addDays(to, -(len - 1)), to };
}

export function daysInMonth(monthStart: string): number {
    const d = new Date(`${monthStart}T00:00:00Z`);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
}

/** First day of every month the range touches, e.g. ['2025-06-01', '2025-07-01']. */
export function monthsInRange(r: DateRange): string[] {
    const out: string[] = [];
    let cur = `${r.from.slice(0, 7)}-01`;
    while (cur <= r.to) {
        out.push(cur);
        const d = new Date(`${cur}T00:00:00Z`);
        cur = toStr(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
    }
    return out;
}

export interface MonthlyTarget {
    month: string; // first day of the month
    units: number;
    revenue: number;
}

/**
 * A monthly target counts in proportion to how many of that month's days fall inside the range:
 * a range covering half of June counts half of June's target.
 */
export function prorateTargets(
    targets: readonly MonthlyTarget[],
    r: DateRange,
): { units: number; revenue: number } {
    let units = 0;
    let revenue = 0;
    for (const t of targets) {
        const monthEnd = addDays(t.month, daysInMonth(t.month) - 1);
        const from = t.month > r.from ? t.month : r.from;
        const to = monthEnd < r.to ? monthEnd : r.to;
        if (from > to) continue;
        const share = (diffDays(from, to) + 1) / daysInMonth(t.month);
        units += t.units * share;
        revenue += t.revenue * share;
    }
    return { units: Math.round(units * 10) / 10, revenue: Math.round(revenue) };
}
