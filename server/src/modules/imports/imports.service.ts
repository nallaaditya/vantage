import { HttpStatus, Injectable, OnModuleInit } from '@nestjs/common';
import { DatabaseService } from '../../core/database/database.service';
import { ApiException } from '../../core/http/api-exception';
import { StorageService } from '../../core/storage/storage.service';
import {
    cellText,
    normaliseHeaders,
    listSheetNames,
    readSheetRows,
} from '../../core/xlsx/xlsx-read';
import { XlsxStreamWriter } from '../../core/xlsx/xlsx-write';
import { ErrorCode } from '../../shared/enums/error-code.enum';
import { FilesService, UploadRow } from '../files/files.service';
import { IngestRepository } from '../ingest/ingest.repository';
import { JobsService } from '../jobs/jobs.service';
import { JobContext, JobOutcome, JobType } from '../jobs/jobs.types';
import { PreviewDto } from './imports.dto';
import { suggestMapping } from './import-fields';
import {
    Lookup,
    Mapping,
    transformLeadRow,
    TransformedRow,
    validateMapping,
} from './import-transform';

const BATCH_SIZE = 500;
const SAMPLE_ROWS = 5;
const PREVIEW_ROWS = 20;
const PREVIEW_SCAN_LIMIT = 500;
const MAX_RECORDED_ERRORS = 20;

interface Table {
    headers: string[];
    rows: AsyncGenerator<{ number: number; cells: unknown[] }, void>;
    close(): void;
}

@Injectable()
export class ImportsService implements OnModuleInit {
    constructor(
        private readonly db: DatabaseService,
        private readonly storage: StorageService,
        private readonly files: FilesService,
        private readonly ingest: IngestRepository,
        private readonly jobs: JobsService,
    ) {}

    onModuleInit(): void {
        this.jobs.register(JobType.ImportLeads, (ctx) => this.run(ctx));
    }

    /** Opens a sheet: the first row is the header, the rest are data rows. */
    private async openTable(upload: UploadRow, sheet?: string): Promise<Table> {
        const stream = await this.storage.read(upload.s3Key);
        const rows = readSheetRows(stream, sheet);
        try {
            const first = await rows.next();
            if (first.done) throw new Error('empty sheet');
            return {
                headers: normaliseHeaders(first.value.cells),
                rows,
                close: () => stream.destroy(),
            };
        } catch {
            stream.destroy();
            throw new ApiException(ErrorCode.FILE_UNREADABLE);
        }
    }

    async inspect(uploadId: string) {
        const upload = await this.files.requireReady(uploadId);
        let names: string[];
        try {
            names = await listSheetNames(await this.storage.read(upload.s3Key));
        } catch {
            throw new ApiException(ErrorCode.FILE_UNREADABLE);
        }
        const sheets = [];
        for (const name of names) {
            const table = await this.openTable(upload, name).catch(() => null);
            if (!table) continue;
            const sample: string[][] = [];
            for await (const row of table.rows) {
                sample.push(table.headers.map((_, i) => cellText(row.cells[i])));
                if (sample.length === SAMPLE_ROWS) break;
            }
            table.close();
            sheets.push({
                name,
                headers: table.headers,
                sample,
                suggested: suggestMapping(table.headers),
            });
        }
        if (!sheets.length) throw new ApiException(ErrorCode.FILE_UNREADABLE);
        return { fileName: upload.fileName, sheets };
    }

    private async lookup(): Promise<Lookup> {
        const [branches, reps] = await Promise.all([
            this.db.query<{ id: string }>('SELECT id FROM branches'),
            this.db.query<{ id: string; branchId: string }>(
                'SELECT id, branch_id AS "branchId" FROM reps',
            ),
        ]);
        return {
            branchIds: new Set(branches.map((b) => b.id)),
            repBranch: new Map(reps.map((r) => [r.id, r.branchId])),
        };
    }

    private async checked(uploadId: string, sheet: string, mapping: Mapping) {
        const upload = await this.files.requireReady(uploadId);
        const table = await this.openTable(upload, sheet);
        const problems = validateMapping(mapping, table.headers);
        if (problems.length) {
            table.close();
            throw new ApiException(ErrorCode.MAPPING_INVALID, HttpStatus.BAD_REQUEST, problems);
        }
        return { upload, table };
    }

    /** Dry run over the first rows: what would be saved and what would be rejected, and why. */
    async preview(uploadId: string, sheet: string, mapping: Mapping) {
        const { table } = await this.checked(uploadId, sheet, mapping);
        const lookup = await this.lookup();
        const out = { scanned: 0, ok: 0, rejected: 0, rows: [] as PreviewDto['rows'] };
        for await (const row of table.rows) {
            const res = transformLeadRow(table.headers, row.cells, mapping, lookup);
            out.scanned++;
            if (res.ok) out.ok++;
            else out.rejected++;
            if (out.rows.length < PREVIEW_ROWS) {
                const lead = res.ok ? res.value.lead : null;
                out.rows.push({
                    row: row.number,
                    errors: res.ok ? [] : res.errors,
                    source: table.headers.map((_, i) => cellText(row.cells[i])),
                    lead: lead && {
                        id: lead.id,
                        customerName: lead.customerName,
                        status: lead.status,
                        branchId: lead.branchId,
                        createdAt: lead.createdAt,
                        dealValue: lead.dealValue,
                    },
                });
            }
            if (out.scanned >= PREVIEW_SCAN_LIMIT) break;
        }
        table.close();
        return out;
    }

    async start(uploadId: string, sheet: string, mapping: Mapping): Promise<string> {
        const { upload, table } = await this.checked(uploadId, sheet, mapping);
        table.close();
        const job = await this.jobs.enqueue(JobType.ImportLeads, upload.fileName, {
            uploadId,
            sheet,
            mapping,
        });
        return job.id;
    }

    /** The background job: stream the sheet, save valid rows in batches, write rejected rows to a file. */
    private async run(ctx: JobContext): Promise<JobOutcome> {
        const { uploadId, sheet, mapping } = ctx.params as {
            uploadId: string;
            sheet: string;
            mapping: Mapping;
        };
        const upload = await this.files.requireReady(uploadId);
        const table = await this.openTable(upload, sheet);
        const lookup = await this.lookup();
        const batchId = await this.ingest.createBatch('excel', upload.fileName);

        const rejectedKey = `exports/${ctx.jobId}/rejected-rows.xlsx`;
        let rejectedFile: XlsxStreamWriter | null = null;
        const errors: { entity: string; ref: string; message: string }[] = [];
        const seen = new Set<string>();
        let batch: TransformedRow[] = [];
        let read = 0;
        let saved = 0;
        let rejected = 0;

        const flush = async () => {
            if (!batch.length) return;
            const rows = batch;
            batch = [];
            await this.db.transaction(async (client) => {
                await this.ingest.write(
                    client,
                    'lead',
                    rows.map((r) => r.lead),
                    batchId,
                );
                const deliveries = rows.flatMap((r) =>
                    r.delivery ? [{ ...r.delivery, daysToDeliver: 0, delayReason: null }] : [],
                );
                if (deliveries.length)
                    await this.ingest.write(client, 'delivery', deliveries, batchId);
            });
            saved += rows.length;
        };

        try {
            for await (const row of table.rows) {
                read++;
                const res = transformLeadRow(table.headers, row.cells, mapping, lookup);
                let problems = res.ok ? [] : res.errors;
                if (res.ok) {
                    if (seen.has(res.value.lead.id))
                        problems = ['Lead ID appears earlier in this file'];
                    else seen.add(res.value.lead.id);
                }
                if (res.ok && !problems.length) {
                    batch.push(res.value);
                    if (batch.length >= BATCH_SIZE) await flush();
                } else {
                    rejected++;
                    rejectedFile ??= new XlsxStreamWriter(
                        this.storage,
                        rejectedKey,
                        'Rejected rows',
                        ['Row', 'Why it was rejected', ...table.headers],
                    );
                    rejectedFile.addRow([
                        row.number,
                        problems.join('; '),
                        ...table.headers.map((_, i) => row.cells[i] ?? null),
                    ]);
                    if (errors.length < MAX_RECORDED_ERRORS) {
                        errors.push({
                            entity: 'lead',
                            ref: `row ${row.number}`,
                            message: problems.join('; '),
                        });
                    }
                }
                ctx.progress(read);
            }
            await flush();
            await rejectedFile?.finish();
            await this.ingest.finishBatch(batchId, 'succeeded', saved, rejected, errors);
        } catch (err) {
            table.close();
            await rejectedFile?.finish().catch(() => undefined);
            await this.ingest.finishBatch(batchId, 'failed', saved, rejected, errors);
            throw err;
        }
        table.close();

        const base = upload.fileName.replace(/\.[^.]+$/, '');
        return {
            result: { rowsRead: read, rowsSaved: saved, rowsRejected: rejected, batchId },
            file: rejectedFile
                ? { key: rejectedKey, name: `rejected-rows-${base}.xlsx` }
                : undefined,
        };
    }
}
