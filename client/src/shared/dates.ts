/** Plain 'YYYY-MM-DD' date helpers in UTC, matching the server. */
const DAY_MS = 86_400_000;
const toMs = (d: string): number => Date.parse(`${d}T00:00:00Z`);

export function addDays(d: string, n: number): string {
    return new Date(toMs(d) + n * DAY_MS).toISOString().slice(0, 10);
}

export function monthStart(d: string): string {
    return `${d.slice(0, 7)}-01`;
}

/** Moves a date by whole months, keeping the day of month (or the month's last day when it is shorter). */
export function addMonths(d: string, n: number): string {
    const [y, m, day] = d.split('-').map(Number);
    const first = new Date(Date.UTC(y, m - 1 + n, 1));
    const last = new Date(
        Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
    ).getUTCDate();
    first.setUTCDate(Math.min(day, last));
    return first.toISOString().slice(0, 10);
}

/** Days from a to b (b - a). */
export function diffDays(a: string, b: string): number {
    return Math.round((toMs(b) - toMs(a)) / DAY_MS);
}
