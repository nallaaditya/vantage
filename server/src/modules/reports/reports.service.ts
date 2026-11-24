import { HttpStatus, Injectable } from '@nestjs/common';
import { DatabaseService } from '../../core/database/database.service';
import { ApiException } from '../../core/http/api-exception';
import { ErrorCode } from '../../shared/enums/error-code.enum';
import { CHARTS, DIMENSION_IDS, ReportConfig } from './reports.dto';
import { aggregateAllowed, buildReportSql, FIELDS, pearson } from './reports.query';

interface ReportRow {
    id: string;
    name: string;
    description: string | null;
    config: ReportConfig;
    show_on_dashboard: boolean;
    created_at: Date;
    updated_at: Date;
}

const toReport = (r: ReportRow) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    config: r.config,
    showOnDashboard: r.show_on_dashboard,
    createdAt: r.created_at.toISOString(),
    updatedAt: r.updated_at.toISOString(),
});

const QUERY_TIMEOUT_MS = 5000;

@Injectable()
export class ReportsService {
    constructor(private readonly db: DatabaseService) {}

    catalog() {
        return {
            charts: [...CHARTS],
            dimensions: [...DIMENSION_IDS],
            fields: (Object.keys(FIELDS) as Array<keyof typeof FIELDS>).map((id) => ({
                id,
                aggregates: [...FIELDS[id].aggregates],
            })),
        };
    }

    /** Runs a report description against the leads. It can only read, and it is cut off after five seconds. */
    async run(config: ReportConfig) {
        for (const m of config.measures) {
            if (!aggregateAllowed(m.field, m.aggregate)) {
                throw new ApiException(ErrorCode.VALIDATION_FAILED, HttpStatus.BAD_REQUEST, {
                    message: `${m.aggregate} is not available for ${m.field}`,
                });
            }
        }
        const { sql, params } = buildReportSql(config);
        const rows = await this.db.transaction(async (client) => {
            await client.query(`SET LOCAL statement_timeout = ${QUERY_TIMEOUT_MS}`);
            await client.query('SET LOCAL transaction_read_only = on');
            return (await client.query(sql, params)).rows as Array<Record<string, unknown>>;
        });
        const series = config.measures.map((_, i) =>
            rows.map((r) => (r[`m${i}`] === null ? null : Number(r[`m${i}`]))),
        );
        const pairs = rows
            .map((_, k) => [series[0]?.[k], series[1]?.[k]] as const)
            .filter(
                (p): p is readonly [number, number] =>
                    p[0] !== null && p[1] !== null && p[1] !== undefined,
            );
        return {
            labels: rows.map((r) => String(r.label)),
            series,
            correlation:
                config.measures.length >= 2
                    ? pearson(
                          pairs.map((p) => p[0]),
                          pairs.map((p) => p[1]),
                      )
                    : null,
        };
    }

    async list() {
        const rows = await this.db.query<ReportRow>('SELECT * FROM reports ORDER BY created_at');
        return { items: rows.map(toReport) };
    }

    private async find(id: string): Promise<ReportRow> {
        const rows = await this.db.query<ReportRow>('SELECT * FROM reports WHERE id = $1', [id]);
        if (!rows[0]) throw new ApiException(ErrorCode.NOT_FOUND, HttpStatus.NOT_FOUND);
        return rows[0];
    }

    async get(id: string) {
        return toReport(await this.find(id));
    }

    async runSaved(id: string) {
        return this.run((await this.find(id)).config);
    }

    async create(body: {
        name: string;
        description: string | null;
        config: ReportConfig;
        showOnDashboard: boolean;
    }) {
        const rows = await this.db.query<ReportRow>(
            `INSERT INTO reports (name, description, config, show_on_dashboard)
       VALUES ($1, $2, $3::jsonb, $4) RETURNING *`,
            [body.name, body.description, JSON.stringify(body.config), body.showOnDashboard],
        );
        return toReport(rows[0]);
    }

    async update(
        id: string,
        body: {
            name: string;
            description: string | null;
            config: ReportConfig;
            showOnDashboard: boolean;
        },
    ) {
        await this.find(id);
        const rows = await this.db.query<ReportRow>(
            `UPDATE reports SET name = $2, description = $3, config = $4::jsonb,
         show_on_dashboard = $5, updated_at = now() WHERE id = $1 RETURNING *`,
            [id, body.name, body.description, JSON.stringify(body.config), body.showOnDashboard],
        );
        return toReport(rows[0]);
    }

    async remove(id: string) {
        await this.find(id);
        await this.db.query('DELETE FROM reports WHERE id = $1', [id]);
    }
}
