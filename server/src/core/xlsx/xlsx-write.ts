import { PassThrough } from 'node:stream';
import ExcelJS from 'exceljs';
import { StorageService } from '../storage/storage.service';

export const XLSX_CONTENT_TYPE =
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/**
 * Writes an .xlsx row by row straight into S3 (multipart), so memory stays flat for any row count.
 * The file starts uploading as soon as it is created; call finish() to close it.
 */
export class XlsxStreamWriter {
    private readonly workbook: ExcelJS.stream.xlsx.WorkbookWriter;
    private readonly sheet: ExcelJS.Worksheet;
    private readonly upload: Promise<void>;
    rows = 0;

    constructor(storage: StorageService, key: string, sheetName: string, headers: string[]) {
        const pass = new PassThrough();
        this.workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
            stream: pass,
            useStyles: true,
            useSharedStrings: false,
        });
        this.sheet = this.workbook.addWorksheet(sheetName, {
            views: [{ state: 'frozen', ySplit: 1 }],
        });
        const header = this.sheet.addRow(headers);
        header.font = { bold: true };
        header.commit();
        this.upload = storage.write(key, pass, XLSX_CONTENT_TYPE);
        this.upload.catch(() => undefined); // surfaced by finish()
    }

    addRow(values: unknown[]): void {
        this.sheet.addRow(values).commit();
        this.rows++;
    }

    async finish(): Promise<void> {
        await this.sheet.commit();
        await this.workbook.commit();
        await this.upload;
    }
}
