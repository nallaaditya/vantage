/** Plain 'YYYY-MM-DD' date helpers in UTC, matching the server. */
const DAY_MS = 86_400_000;
const toMs = (d: string): number => Date.parse(`${d}T00:00:00Z`);

export function addDays(d: string, n: number): string {
    return new Date(toMs(d) + n * DAY_MS).toISOString().slice(0, 10);
}

export function monthStart(d: string): string {
    return `${d.slice(0, 7)}-01`;
}
