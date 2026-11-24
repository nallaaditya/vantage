import { Readable } from 'node:stream';
import ExcelJS from 'exceljs';
import { MemoryStorage } from '../../../test/support/memory-storage';
import { listSheetNames, normaliseHeaders, readSheetRows } from './xlsx-read';
import { XlsxStreamWriter } from './xlsx-write';

async function workbookBuffer(): Promise<Buffer> {
    const wb = new ExcelJS.Workbook();
    const a = wb.addWorksheet('Leads');
    a.addRow(['Lead ID', 'First', 'Last', 'Value']);
    a.addRow(['L1', 'Asha', { richText: [{ text: 'Rao' }] }, 125000]);
    a.addRow([]);
    a.addRow(['L2', 'Ravi', 'Kumar', { formula: 'A1', result: 5 }]);
    const b = wb.addWorksheet('Other');
    b.addRow(['x']);
    b.addRow(['y']);
    return Buffer.from(await wb.xlsx.writeBuffer());
}

describe('xlsx streaming', () => {
    it('lists sheets and reads a named sheet, skipping blank rows', async () => {
        const buf = await workbookBuffer();
        expect(await listSheetNames(Readable.from([buf]))).toEqual(['Leads', 'Other']);

        const rows = [];
        for await (const r of readSheetRows(Readable.from([buf]), 'Other')) rows.push(r.cells);
        expect(rows).toEqual([['x'], ['y']]);

        const leads = [];
        for await (const r of readSheetRows(Readable.from([buf]), 'Leads')) leads.push(r.cells);
        expect(leads).toHaveLength(3);
        expect(leads[1]).toEqual(['L1', 'Asha', 'Rao', 125000]);
        expect(leads[2][3]).toBe(5);
    });

    it('makes headers unique and non-empty', () => {
        expect(normaliseHeaders(['Name', '', 'Name', null])).toEqual([
            'Name',
            'Column 2',
            'Name (2)',
            'Column 4',
        ]);
    });

    it('writes a file that reads back', async () => {
        const storage = new MemoryStorage();
        const w = new XlsxStreamWriter(storage, 'out.xlsx', 'Rejected', ['Row', 'Error']);
        w.addRow([3, 'bad status']);
        await w.finish();
        const rows = [];
        for await (const r of readSheetRows(await storage.read('out.xlsx'))) rows.push(r.cells);
        expect(rows).toEqual([
            ['Row', 'Error'],
            [3, 'bad status'],
        ]);
    });
});
