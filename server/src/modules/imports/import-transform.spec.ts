import { suggestMapping } from './import-fields';
import {
    Lookup,
    Mapping,
    parseDate,
    parseMoney,
    transformLeadRow,
    validateMapping,
} from './import-transform';

const headers = [
    'Lead ID',
    'First',
    'Last',
    'Source',
    'Car',
    'Stage',
    'Rep ID',
    'Branch',
    'Created',
    'Value',
];
const mapping: Mapping = {
    id: { columns: ['Lead ID'], separator: ' ' },
    customerName: { columns: ['First', 'Last'], separator: ' ' },
    source: { columns: ['Source'], separator: ' ' },
    model: { columns: ['Car'], separator: ' ' },
    status: { columns: ['Stage'], separator: ' ' },
    repId: { columns: ['Rep ID'], separator: ' ' },
    branchId: { columns: ['Branch'], separator: ' ' },
    createdAt: { columns: ['Created'], separator: ' ' },
    dealValue: { columns: ['Value'], separator: ' ' },
};
const lookup: Lookup = { branchIds: new Set(['B1']), repBranch: new Map([['R1', 'B1']]) };
const row = (over: Record<number, unknown> = {}) => {
    const cells: unknown[] = [
        'L1',
        'Asha',
        'Rao',
        'Walk In',
        'Camry',
        'Test Drive',
        'R1',
        'B1',
        '31/12/2025',
        '₹12,50,000',
    ];
    Object.entries(over).forEach(([i, v]) => (cells[Number(i)] = v));
    return cells;
};

describe('lead row transform', () => {
    it('joins columns, normalises words and parses day-first dates and rupee text', () => {
        const res = transformLeadRow(headers, row(), mapping, lookup);
        expect(res.ok).toBe(true);
        if (!res.ok) return;
        expect(res.value.lead).toMatchObject({
            id: 'L1',
            customerName: 'Asha Rao',
            source: 'walk_in',
            status: 'test_drive',
            createdAt: '2025-12-31T00:00:00.000Z',
            dealValue: 1250000,
        });
        expect(res.value.lead.history).toHaveLength(2);
        expect(res.value.delivery).toBeNull();
    });

    it('gives a delivered lead a delivery so revenue counts it', () => {
        const res = transformLeadRow(headers, row({ 5: 'delivered' }), mapping, lookup);
        expect(res.ok && res.value.delivery).toEqual({
            leadId: 'L1',
            orderDate: '2025-12-31',
            deliveryDate: '2025-12-31',
        });
    });

    it.each([
        [5, 'wrong', 'Status "wrong"'],
        [8, '31/02/2025', 'not a date'],
        [9, 'lots', 'not a number'],
        [6, 'R9', 'does not exist'],
        [7, 'B2', 'does not exist'],
        [0, '', 'Lead ID is empty'],
    ])('rejects column %i = %p', (col, value, message) => {
        const res = transformLeadRow(headers, row({ [col]: value }), mapping, lookup);
        expect(res.ok).toBe(false);
        if (!res.ok) expect(res.errors.join('|')).toContain(message);
    });

    it('rejects a rep who works at another branch', () => {
        const other: Lookup = {
            branchIds: new Set(['B1', 'B2']),
            repBranch: new Map([['R1', 'B2']]),
        };
        const res = transformLeadRow(headers, row(), mapping, other);
        expect(!res.ok && res.errors[0]).toContain('does not work at branch');
    });
});

describe('mapping rules', () => {
    it('accepts a good mapping', () => expect(validateMapping(mapping, headers)).toEqual([]));
    it('rejects a column used twice, an unmapped required field and joining on a single-column field', () => {
        const bad: Mapping = {
            ...mapping,
            model: { columns: ['First'], separator: ' ' },
            status: { columns: ['Stage', 'Value'], separator: ' ' },
        };
        delete bad.branchId;
        const errors = validateMapping(bad, headers).join('|');
        expect(errors).toContain('"First" is used more than once');
        expect(errors).toContain('Status takes one column');
        expect(errors).toContain('Branch ID is not mapped');
    });
    it('suggests columns from common header spellings', () => {
        const s = suggestMapping(['Lead ID', 'Customer Name', 'Assigned To', 'Deal Value']);
        expect(Object.keys(s).sort()).toEqual(['customerName', 'dealValue', 'id', 'repId']);
    });
});

describe('parsers', () => {
    it('reads Excel serial numbers, ISO and day-first text', () => {
        expect(parseDate(45_658)?.toISOString().slice(0, 10)).toBe('2025-01-01');
        expect(parseDate('2025-03-04T10:30:00')?.toISOString()).toBe('2025-03-04T10:30:00.000Z');
        expect(parseDate('4-3-2025')?.toISOString().slice(0, 10)).toBe('2025-03-04');
        expect(parseDate('hello')).toBeNull();
    });
    it('reads money with symbols and separators', () => {
        expect(parseMoney('Rs. 1,25,000.50')).toBe(125000.5);
        expect(parseMoney('abc')).toBeNull();
    });
});
