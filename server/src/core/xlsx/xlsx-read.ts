import { Readable } from 'node:stream';
import ExcelJS from 'exceljs';

export interface SheetRow {
    /** Row number in the sheet (1-based), so rejected rows can point back at the file. */
    number: number;
    /** Cell values in column order, index 0 = first column. */
    cells: unknown[];
}

/** One cell as plain text. Dates, rich text, formulas and hyperlinks all become readable strings. */
export function cellText(v: unknown): string {
    if (v === null || v === undefined) return '';
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    if (typeof v === 'object') {
        const o = v as Record<string, unknown>;
        if (Array.isArray(o.richText))
            return (o.richText as { text: string }[])
                .map((r) => r.text)
                .join('')
                .trim();
        if ('result' in o) return cellText(o.result);
        if ('text' in o) return cellText(o.text);
        if ('error' in o) return '';
    }
    return String(v).trim();
}

/** A cell as a plain value: formulas give their result, rich text its text; numbers and dates stay typed. */
export function cellValue(v: unknown): unknown {
    if (v === null || v === undefined || v instanceof Date) return v ?? null;
    if (typeof v === 'object') {
        const o = v as Record<string, unknown>;
        return 'result' in o ? cellValue(o.result) : cellText(v) || null;
    }
    return v;
}

const isBlank = (cells: unknown[]) => cells.every((c) => cellText(c) === '');

/**
 * Streams the rows of one sheet (by name, or the first when omitted) without loading the file.
 * Closing the loop early stops reading.
 */
export async function* readSheetRows(
    source: Readable,
    sheet?: string,
): AsyncGenerator<SheetRow, void> {
    const reader = new ExcelJS.stream.xlsx.WorkbookReader(source, {
        worksheets: 'emit',
        sharedStrings: 'cache',
        hyperlinks: 'ignore',
        styles: 'ignore',
        entries: 'ignore',
    });
    let index = 0;
    for await (const ws of reader) {
        const name = (ws as unknown as { name?: string }).name ?? `Sheet${++index}`;
        if (sheet && name !== sheet) continue;
        for await (const row of ws) {
            const values = (row.values as unknown[]).slice(1).map(cellValue);
            if (!isBlank(values)) yield { number: row.number, cells: values };
        }
        return;
    }
}

export interface SheetPreview {
    name: string;
    headers: string[];
    sample: string[][];
}

/** Makes header names unique and non-empty: blank becomes "Column 3", a repeat becomes "Name (2)". */
export function normaliseHeaders(cells: unknown[]): string[] {
    const seen = new Map<string, number>();
    return cells.map((c, i) => {
        const base = cellText(c) || `Column ${i + 1}`;
        const n = (seen.get(base) ?? 0) + 1;
        seen.set(base, n);
        return n === 1 ? base : `${base} (${n})`;
    });
}

/** Sheet names, in workbook order. Reads only the workbook index, not the rows. */
export async function listSheetNames(source: Readable): Promise<string[]> {
    const reader = new ExcelJS.stream.xlsx.WorkbookReader(source, {
        worksheets: 'emit',
        sharedStrings: 'ignore',
        hyperlinks: 'ignore',
        styles: 'ignore',
        entries: 'ignore',
    });
    const names: string[] = [];
    let index = 0;
    for await (const ws of reader) {
        names.push((ws as unknown as { name?: string }).name ?? `Sheet${++index}`);
        for await (const _row of ws) void _row; // the reader must be drained to reach the next sheet
    }
    return names;
}
