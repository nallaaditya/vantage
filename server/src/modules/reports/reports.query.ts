import { CREATED } from '../metrics/metrics.repository';
import type { ReportConfig } from './reports.dto';

/**
 * Everything a report may ask for is listed here. A request names things by id; the SQL text comes
 * only from these tables, so nothing a user types ever reaches the query as code.
 */
const JOINS = {
    branch: 'LEFT JOIN branches b ON b.id = l.branch_id',
    rep: 'LEFT JOIN reps r ON r.id = l.rep_id',
    delivery: 'LEFT JOIN deliveries dl ON dl.lead_id = l.id',
} as const;
type JoinKey = keyof typeof JOINS;

export const DIMENSIONS = {
    branch: { sql: 'b.name', joins: ['branch'] },
    rep: { sql: 'r.name', joins: ['rep'] },
    source: { sql: "COALESCE(l.source, 'unknown')", joins: [] },
    model: { sql: "COALESCE(l.model, 'unknown')", joins: [] },
    status: { sql: 'l.status', joins: [] },
    lostReason: { sql: "COALESCE(l.lost_reason, 'none')", joins: [] },
    createdMonth: {
        sql: "to_char(date_trunc('month', l.created_at AT TIME ZONE 'UTC'), 'YYYY-MM')",
        joins: [],
    },
    deliveredMonth: {
        sql: "to_char(date_trunc('month', dl.delivery_date), 'YYYY-MM')",
        joins: ['delivery'],
    },
} as const satisfies Record<string, { sql: string; joins: readonly JoinKey[] }>;
export type DimensionId = keyof typeof DIMENSIONS;

/** What can be measured, and with which aggregates. */
export const FIELDS = {
    leads: { aggregates: ['count'], joins: [] },
    dealValue: { aggregates: ['sum', 'avg', 'min', 'max'], joins: [] },
    daysToDeliver: { aggregates: ['avg', 'min', 'max'], joins: ['delivery'] },
    conversion: { aggregates: ['rate'], joins: [] },
} as const satisfies Record<string, { aggregates: readonly string[]; joins: readonly JoinKey[] }>;
export type FieldId = keyof typeof FIELDS;

const COLUMN: Record<Exclude<FieldId, 'leads' | 'conversion'>, string> = {
    dealValue: 'l.deal_value',
    daysToDeliver: 'dl.days_to_deliver',
};

function measureSql(field: FieldId, aggregate: string): string {
    if (field === 'leads') return 'count(*)::float8';
    if (field === 'conversion') return "avg((l.status = 'delivered')::int)::float8";
    return `${aggregate}(${COLUMN[field]})::float8`;
}

/** True when the field offers that aggregate: "sum of days to deliver" is not on the list. */
export const aggregateAllowed = (field: FieldId, aggregate: string): boolean =>
    (FIELDS[field].aggregates as readonly string[]).includes(aggregate);

export function buildReportSql(config: ReportConfig): { sql: string; params: unknown[] } {
    const dim = DIMENSIONS[config.dimension];
    const joins = new Set<JoinKey>(dim.joins);
    for (const m of config.measures) FIELDS[m.field].joins.forEach((j) => joins.add(j));

    const params: unknown[] = [];
    const where: string[] = [`${dim.sql} IS NOT NULL`];
    const f = config.filters;
    const add = (sql: string, value: unknown) => {
        params.push(value);
        where.push(sql.replace('?', `$${params.length}`));
    };
    if (f.from) add(`${CREATED} >= ?::date`, f.from);
    if (f.to) add(`${CREATED} <= ?::date`, f.to);
    if (f.branchId) add('l.branch_id = ?', f.branchId);
    if (f.repId) add('l.rep_id = ?', f.repId);
    if (f.source) add('l.source = ?', f.source);
    if (f.model) add('l.model = ?', f.model);
    if (f.statuses?.length) add('l.status = ANY(?::text[])', f.statuses);
    params.push(config.limit);

    const columns = config.measures.map((m, i) => `${measureSql(m.field, m.aggregate)} AS m${i}`);
    const order =
        config.sort.by === 'label'
            ? `1 ${config.sort.dir === 'desc' ? 'DESC' : 'ASC'}`
            : `m0 ${config.sort.dir === 'asc' ? 'ASC' : 'DESC'} NULLS LAST`;

    return {
        sql: `SELECT ${dim.sql} AS label, ${columns.join(', ')}
       FROM leads l ${[...joins].map((j) => JOINS[j]).join(' ')}
       WHERE ${where.join(' AND ')}
       GROUP BY 1 ORDER BY ${order} LIMIT $${params.length}`,
        params,
    };
}

/** Pearson correlation of two columns, -1 to 1; null when there are too few points or no spread. */
export function pearson(xs: number[], ys: number[]): number | null {
    const n = Math.min(xs.length, ys.length);
    if (n < 3) return null;
    const mx = xs.slice(0, n).reduce((a, b) => a + b, 0) / n;
    const my = ys.slice(0, n).reduce((a, b) => a + b, 0) / n;
    let sxy = 0;
    let sxx = 0;
    let syy = 0;
    for (let i = 0; i < n; i++) {
        sxy += (xs[i] - mx) * (ys[i] - my);
        sxx += (xs[i] - mx) ** 2;
        syy += (ys[i] - my) ** 2;
    }
    if (sxx === 0 || syy === 0) return null;
    return Math.round((sxy / Math.sqrt(sxx * syy)) * 1000) / 1000;
}
