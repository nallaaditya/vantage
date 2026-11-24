import { Injectable, OnModuleInit } from '@nestjs/common';
import { PassThrough } from 'node:stream';
import { once } from 'node:events';
import { StorageService } from '../../core/storage/storage.service';
import { XlsxStreamWriter } from '../../core/xlsx/xlsx-write';
import { JobsService } from '../jobs/jobs.service';
import { JobContext, JobOutcome, JobType } from '../jobs/jobs.types';
import { LeadsRepository, LeadListRow, toLeadDto } from '../leads/leads.repository';
import { ExportParams } from './exports.dto';

/** Column names are chosen so the import wizard recognises them: export, edit, import again. */
const COLUMNS: Array<[string, (r: LeadListRow) => unknown]> = [
    ['Lead ID', (r) => r.id],
    ['Customer', (r) => r.customerName],
    ['Phone', (r) => r.phone],
    ['Source', (r) => r.source],
    ['Model', (r) => r.model],
    ['Status', (r) => r.status],
    ['Rep ID', (r) => r.repId],
    ['Sales rep', (r) => r.repName],
    ['Branch ID', (r) => r.branchId],
    ['Branch name', (r) => r.branchName],
    ['Created', (r) => r.createdAt.toISOString()],
    ['Last activity', (r) => r.lastActivityAt.toISOString()],
    ['Expected close', (r) => r.expectedCloseDate],
    ['Deal value', (r) => r.dealValue],
    ['Lost reason', (r) => r.lostReason],
    ['Delivery date', (r) => r.deliveryDate],
];

@Injectable()
export class ExportsService implements OnModuleInit {
    constructor(
        private readonly jobs: JobsService,
        private readonly leads: LeadsRepository,
        private readonly storage: StorageService,
    ) {}

    onModuleInit(): void {
        this.jobs.register(JobType.ExportLeads, (ctx) => this.run(ctx));
    }

    async start(params: ExportParams): Promise<string> {
        const job = await this.jobs.enqueue(JobType.ExportLeads, 'Leads export', params);
        return job.id;
    }

    private async run(ctx: JobContext): Promise<JobOutcome> {
        const { format, filters, ids } = ctx.params as ExportParams;
        const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
        const name = `leads-${stamp}.${format}`;
        const key = `exports/${ctx.jobId}/${name}`;
        let written = 0;

        if (format === 'xlsx') {
            const out = new XlsxStreamWriter(
                this.storage,
                key,
                'Leads',
                COLUMNS.map(([h]) => h),
            );
            for await (const page of this.leads.pages(filters, ids)) {
                for (const row of page) out.addRow(COLUMNS.map(([, get]) => get(row)));
                ctx.progress((written += page.length));
            }
            await out.finish();
        } else {
            const pass = new PassThrough();
            const upload = this.storage.write(key, pass, 'application/json');
            upload.catch(() => undefined);
            pass.write('[');
            for await (const page of this.leads.pages(filters, ids)) {
                for (const row of page) {
                    const chunk = `${written ? ',' : ''}\n${JSON.stringify(toLeadDto(row))}`;
                    if (!pass.write(chunk)) await once(pass, 'drain');
                    written++;
                }
                ctx.progress(written);
            }
            pass.end('\n]\n');
            await upload;
        }
        return { result: { rows: written, format }, file: { key, name } };
    }
}
