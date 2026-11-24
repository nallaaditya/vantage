import { reportConfigSchema } from './reports.dto';
import { buildReportSql, pearson } from './reports.query';

const base = {
    chart: 'bar',
    dimension: 'branch',
    measures: [{ field: 'dealValue', aggregate: 'sum' }],
};
const config = (over: object = {}) => reportConfigSchema.parse({ ...base, ...over });

describe('buildReportSql', () => {
    it('groups by the chosen dimension and joins only what it needs', () => {
        const { sql, params } = buildReportSql(config());
        expect(sql).toContain('LEFT JOIN branches b');
        expect(sql).not.toContain('LEFT JOIN reps');
        expect(sql).not.toContain('LEFT JOIN deliveries');
        expect(sql).toContain('sum(l.deal_value)::float8 AS m0');
        expect(params).toEqual([20]);
    });

    it('joins deliveries for days to deliver and binds every filter as a parameter', () => {
        const { sql, params } = buildReportSql(
            config({
                measures: [{ field: 'daysToDeliver', aggregate: 'avg' }],
                filters: { branchId: "B1'; DROP TABLE leads;--", statuses: ['delivered'] },
            }),
        );
        expect(sql).toContain('LEFT JOIN deliveries dl');
        expect(sql).not.toContain('DROP TABLE');
        expect(params).toEqual(["B1'; DROP TABLE leads;--", ['delivered'], 20]);
    });

    it('sorts by label or by the first measure', () => {
        expect(buildReportSql(config({ sort: { by: 'label', dir: 'asc' } })).sql).toContain(
            'ORDER BY 1 ASC',
        );
        expect(buildReportSql(config()).sql).toContain('ORDER BY m0 DESC NULLS LAST');
    });
});

describe('reportConfigSchema', () => {
    it('refuses anything that is not on the whitelist', () => {
        expect(
            reportConfigSchema.safeParse({ ...base, dimension: 'l.id; DROP TABLE leads' }).success,
        ).toBe(false);
        expect(
            reportConfigSchema.safeParse({
                ...base,
                measures: [{ field: 'dealValue', aggregate: 'sum(1); --' }],
            }).success,
        ).toBe(false);
        expect(reportConfigSchema.safeParse({ ...base, limit: 100000 }).success).toBe(false);
    });

    it('needs two measures for a scatter chart', () => {
        expect(reportConfigSchema.safeParse({ ...base, chart: 'scatter' }).success).toBe(false);
    });
});

describe('pearson', () => {
    it('is 1 for a straight line up, -1 for a straight line down', () => {
        expect(pearson([1, 2, 3, 4], [2, 4, 6, 8])).toBe(1);
        expect(pearson([1, 2, 3, 4], [8, 6, 4, 2])).toBe(-1);
    });

    it('has no answer with too few points or no spread', () => {
        expect(pearson([1, 2], [1, 2])).toBeNull();
        expect(pearson([1, 1, 1], [1, 2, 3])).toBeNull();
    });
});
