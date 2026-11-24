import { leadRecord, LeadRecord } from '../../connectors/record-schemas';
import { cellText } from '../../core/xlsx/xlsx-read';
import { LeadStatus } from '../../shared/enums/lead.enum';
import { ImportField, LEAD_FIELDS, STATUS_VALUES } from './import-fields';

export interface FieldMapping {
    columns: string[];
    /** Put between the columns when more than one feeds the field. */
    separator: string;
}
export type Mapping = Record<string, FieldMapping>;

export interface Lookup {
    branchIds: Set<string>;
    /** rep id → the branch the rep belongs to */
    repBranch: Map<string, string>;
}

export interface TransformedRow {
    lead: LeadRecord;
    delivery: { leadId: string; orderDate: string; deliveryDate: string } | null;
}

export type RowResult = { ok: true; value: TransformedRow } | { ok: false; errors: string[] };

const MS_PER_DAY = 86_400_000;
const FIELD_BY_KEY = new Map(LEAD_FIELDS.map((f) => [f.key, f]));

/** Checks a mapping against the sheet's headers. Returns what is wrong, in plain English. */
export function validateMapping(mapping: Mapping, headers: string[]): string[] {
    const errors: string[] = [];
    const seen = new Set<string>();
    for (const [key, m] of Object.entries(mapping)) {
        const field = FIELD_BY_KEY.get(key);
        if (!field) {
            errors.push(`Unknown field "${key}"`);
            continue;
        }
        if (m.columns.length > 1 && !field.concat) {
            errors.push(`${field.label} takes one column, not ${m.columns.length}`);
        }
        for (const col of m.columns) {
            if (!headers.includes(col)) errors.push(`Column "${col}" is not in the sheet`);
            else if (seen.has(col)) errors.push(`Column "${col}" is used more than once`);
            seen.add(col);
        }
    }
    for (const f of LEAD_FIELDS) {
        if (f.required && !mapping[f.key]?.columns.length) errors.push(`${f.label} is not mapped`);
    }
    return errors;
}

/** Excel dates arrive as Date objects; text dates are read day-first (31/12/2025), as in India. */
export function parseDate(raw: unknown): Date | null {
    if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw;
    if (typeof raw === 'number') {
        return raw > 20_000 && raw < 80_000
            ? new Date(Math.round((raw - 25_569) * MS_PER_DAY))
            : null;
    }
    const s = cellText(raw);
    if (!s) return null;
    let m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(s);
    let parts: number[] | null = null;
    if (m) parts = [+m[1], +m[2], +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0)];
    else if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:[T ](\d{1,2}):(\d{2}))?$/.exec(s))) {
        parts = [+m[3], +m[2], +m[1], +(m[4] ?? 0), +(m[5] ?? 0), 0];
    }
    if (parts) {
        const [y, mo, d, h, mi, sec] = parts;
        const date = new Date(Date.UTC(y, mo - 1, d, h, mi, sec));
        // reject 31/02 style dates that JavaScript would roll into the next month
        return date.getUTCMonth() === mo - 1 && date.getUTCDate() === d ? date : null;
    }
    if (/[a-z]/i.test(s)) {
        const t = Date.parse(`${s} UTC`);
        return Number.isNaN(t) ? null : new Date(t);
    }
    return null;
}

export function parseMoney(raw: unknown): number | null {
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
    const s = cellText(raw).replace(/(rs\.?|inr|₹|\$|,|\s)/gi, '');
    if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
    return Number(s);
}

const snake = (s: string) =>
    s
        .trim()
        .toLowerCase()
        .replace(/[\s-]+/g, '_');

function readField(field: ImportField, mapping: Mapping, byColumn: Map<string, unknown>): unknown {
    const m = mapping[field.key];
    if (!m?.columns.length) return undefined;
    if (m.columns.length === 1) return byColumn.get(m.columns[0]);
    return m.columns
        .map((c) => cellText(byColumn.get(c)))
        .filter(Boolean)
        .join(m.separator);
}

/**
 * Turns one spreadsheet row into a lead the rest of the app understands, or says exactly why not.
 * `cells` lines up with `headers`.
 */
export function transformLeadRow(
    headers: string[],
    cells: unknown[],
    mapping: Mapping,
    lookup: Lookup,
): RowResult {
    const byColumn = new Map(headers.map((h, i) => [h, cells[i]]));
    const errors: string[] = [];
    const raw: Record<string, unknown> = {};

    for (const field of LEAD_FIELDS) {
        const value = readField(field, mapping, byColumn);
        const empty = value === undefined || value === null || cellText(value) === '';
        if (empty) {
            if (field.required && mapping[field.key]) errors.push(`${field.label} is empty`);
            continue;
        }
        switch (field.type) {
            case 'text':
                raw[field.key] = field.key === 'source' ? snake(cellText(value)) : cellText(value);
                break;
            case 'status': {
                const status = snake(cellText(value));
                if (STATUS_VALUES.includes(status)) raw[field.key] = status;
                else
                    errors.push(
                        `${field.label} "${cellText(value)}" is not one of ${STATUS_VALUES.join(', ')}`,
                    );
                break;
            }
            case 'datetime':
            case 'date': {
                const d = parseDate(value);
                if (!d) errors.push(`${field.label} "${cellText(value)}" is not a date`);
                else
                    raw[field.key] =
                        field.type === 'date' ? d.toISOString().slice(0, 10) : d.toISOString();
                break;
            }
            case 'money': {
                const n = parseMoney(value);
                if (n === null) errors.push(`${field.label} "${cellText(value)}" is not a number`);
                else raw[field.key] = n;
                break;
            }
        }
    }
    if (errors.length) return { ok: false, errors };

    const createdAt = raw.createdAt as string;
    const lastActivityAt = (raw.lastActivityAt as string | undefined) ?? createdAt;
    const status = raw.status as LeadStatus;
    if (new Date(lastActivityAt) < new Date(createdAt)) {
        return { ok: false, errors: ['Last activity is before the created date'] };
    }

    const repBranch = lookup.repBranch.get(raw.repId as string);
    if (!lookup.branchIds.has(raw.branchId as string))
        errors.push(`Branch "${raw.branchId}" does not exist`);
    if (repBranch === undefined) errors.push(`Sales rep "${raw.repId}" does not exist`);
    else if (repBranch !== raw.branchId)
        errors.push(`Rep "${raw.repId}" does not work at branch "${raw.branchId}"`);
    if (status === LeadStatus.Lost && !raw.lostReason) raw.lostReason = null;
    if (errors.length) return { ok: false, errors };

    const history = [{ status: LeadStatus.New, timestamp: createdAt, note: null }];
    if (status !== LeadStatus.New) history.push({ status, timestamp: lastActivityAt, note: null });

    const parsed = leadRecord.safeParse({
        ...raw,
        lastActivityAt,
        dealValue: raw.dealValue ?? 0,
        history,
    });
    if (!parsed.success) {
        return {
            ok: false,
            errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
        };
    }

    // revenue in the dashboard comes from deliveries, so a delivered lead needs one
    let delivery: TransformedRow['delivery'] = null;
    if (status === LeadStatus.Delivered) {
        const day = (raw.deliveryDate as string | undefined) ?? lastActivityAt.slice(0, 10);
        delivery = { leadId: parsed.data.id, orderDate: day, deliveryDate: day };
    }
    return { ok: true, value: { lead: parsed.data, delivery } };
}
