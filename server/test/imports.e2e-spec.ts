import { NestFastifyApplication } from '@nestjs/platform-fastify';
import ExcelJS from 'exceljs';
import request from 'supertest';
import { readSheetRows } from '../src/core/xlsx/xlsx-read';
import { createTestApp, memoryStorage } from './support/test-app';

const api = '/api/v1';

async function workbook(rows: unknown[][]): Promise<Buffer> {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Leads');
    ws.addRow([
        'Lead ID',
        'First name',
        'Surname',
        'Source',
        'Model',
        'Stage',
        'Rep ID',
        'Branch',
        'Created',
        'Value',
    ]);
    rows.forEach((r) => ws.addRow(r));
    wb.addWorksheet('Notes').addRow(['ignore me']);
    return Buffer.from(await wb.xlsx.writeBuffer());
}

describe('Excel import (e2e)', () => {
    let app: NestFastifyApplication;
    const http = () => request(app.getHttpServer());

    beforeAll(async () => {
        app = await createTestApp();
        await http().delete(`${api}/ingest/data`).expect(204);
        await http().post(`${api}/ingest/sample`).expect(200);
    });
    afterAll(() => app.close());

    async function upload(file: Buffer, name = 'leads.xlsx'): Promise<string> {
        const created = await http()
            .post(`${api}/files/uploads`)
            .send({ fileName: name, sizeBytes: file.length })
            .expect(201);
        memoryStorage(app).seed(
            created.body.parts[0].url.replace('memory://', '').split('?')[0],
            file,
        );
        await http()
            .post(`${api}/files/uploads/${created.body.id}/complete`)
            .send({ parts: [{ partNumber: 1, etag: 'e' }] })
            .expect(200);
        return created.body.id;
    }

    const mapping = {
        id: { columns: ['Lead ID'], separator: ' ' },
        customerName: { columns: ['First name', 'Surname'], separator: ' ' },
        source: { columns: ['Source'], separator: ' ' },
        model: { columns: ['Model'], separator: ' ' },
        status: { columns: ['Stage'], separator: ' ' },
        repId: { columns: ['Rep ID'], separator: ' ' },
        branchId: { columns: ['Branch'], separator: ' ' },
        createdAt: { columns: ['Created'], separator: ' ' },
        dealValue: { columns: ['Value'], separator: ' ' },
    };

    const rows = [
        [
            'X1',
            'Asha',
            'Rao',
            'Walk In',
            'Camry',
            'Delivered',
            'SR1',
            'B1',
            '15/12/2025',
            3_000_000,
        ],
        [
            'X2',
            'Ravi',
            'Kumar',
            'Website',
            'Fortuner',
            'Negotiation',
            'SR2',
            'B1',
            '20/12/2025',
            4_000_000,
        ],
        ['X3', 'Bad', 'Status', 'Website', 'Camry', 'maybe', 'SR1', 'B1', '20/12/2025', 1],
        ['X4', 'No', 'Rep', 'Website', 'Camry', 'New', 'SR999', 'B1', '20/12/2025', 1],
        ['X1', 'Dup', 'Lead', 'Website', 'Camry', 'New', 'SR1', 'B1', '20/12/2025', 1],
    ];

    it('maps columns, imports valid rows in the background and hands back the rejected ones', async () => {
        const uploadId = await upload(await workbook(rows));

        const inspected = await http()
            .post(`${api}/imports/inspect`)
            .send({ uploadId })
            .expect(200);
        expect(inspected.body.sheets.map((s: { name: string }) => s.name)).toEqual([
            'Leads',
            'Notes',
        ]);
        expect(inspected.body.sheets[0].sample).toHaveLength(5);
        expect(inspected.body.sheets[0].suggested.id.columns).toEqual(['Lead ID']);

        const preview = await http()
            .post(`${api}/imports/preview`)
            .send({ uploadId, sheet: 'Leads', mapping })
            .expect(200);
        expect(preview.body).toMatchObject({ scanned: 5, ok: 3, rejected: 2 });
        expect(preview.body.rows[0].lead.customerName).toBe('Asha Rao');

        const before = (await http().get(`${api}/ingest/status`)).body.counts.leads;
        const started = await http()
            .post(`${api}/imports`)
            .send({ uploadId, sheet: 'Leads', mapping })
            .expect(201);

        let job:
            { status: string; result: Record<string, number>; fileName: string | null } | undefined;
        for (let i = 0; i < 100; i++) {
            job = (await http().get(`${api}/jobs/${started.body.jobId}`)).body;
            if (job?.status === 'succeeded' || job?.status === 'failed') break;
            await new Promise((r) => setTimeout(r, 50));
        }
        expect(job?.status).toBe('succeeded');
        expect(job?.result).toMatchObject({ rowsRead: 5, rowsSaved: 2, rowsRejected: 3 });

        const after = (await http().get(`${api}/ingest/status`)).body.counts;
        expect(after.leads).toBe(before + 2);
        expect(after.deliveries).toBeGreaterThan(160);

        // the rejected file is a real workbook that says why each row failed
        const dl = await http().get(`${api}/jobs/${started.body.jobId}/download`).expect(200);
        expect(dl.body.fileName).toBe('rejected-rows-leads.xlsx');
        const key = dl.body.url.replace('memory://', '').split('?')[0];
        const lines: unknown[][] = [];
        for await (const r of readSheetRows(await memoryStorage(app).read(key)))
            lines.push(r.cells);
        expect(lines[0].slice(0, 2)).toEqual(['Row', 'Why it was rejected']);
        expect(lines).toHaveLength(4);
        expect(String(lines[1][1])).toContain('"maybe"');
        expect(String(lines[3][1])).toContain('earlier in this file');
    });

    it('refuses a mapping that breaks the rules before any job starts', async () => {
        const uploadId = await upload(await workbook(rows));
        const res = await http()
            .post(`${api}/imports`)
            .send({
                uploadId,
                sheet: 'Leads',
                mapping: { ...mapping, model: { columns: ['First name'], separator: ' ' } },
            })
            .expect(400);
        expect(res.body.error.code).toBe('MAPPING_INVALID');
        expect(JSON.stringify(res.body.error.details)).toContain('used more than once');
    });

    it('reports an unreadable file with a typed error', async () => {
        const uploadId = await upload(Buffer.from('this is not a workbook'), 'bad.xlsx');
        const res = await http().post(`${api}/imports/inspect`).send({ uploadId }).expect(400);
        expect(res.body.error.code).toBe('FILE_UNREADABLE');
    });
});
