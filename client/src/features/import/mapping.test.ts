import { describe, expect, it } from 'vitest';
import { missingRequired, setColumns, setSeparator, usedColumns } from './mapping';

describe('column mapping', () => {
    const base = {
        id: { columns: ['Lead ID'], separator: ' ' },
        customerName: { columns: ['First', 'Last'], separator: ' ' },
    };

    it('moves a column from the field that had it to the new field', () => {
        const next = setColumns(base, 'phone', ['Last']);
        expect(next.customerName.columns).toEqual(['First']);
        expect(next.phone.columns).toEqual(['Last']);
        expect([...usedColumns(next)].sort()).toEqual(['First', 'Last', 'Lead ID']);
    });

    it('drops a field that loses its last column and keeps the separator when columns change', () => {
        const next = setColumns(
            { ...base, customerName: { columns: ['First'], separator: ', ' } },
            'phone',
            ['First'],
        );
        expect(next.customerName).toBeUndefined();
        expect(
            setColumns(setSeparator(base, 'customerName', ' - '), 'customerName', [
                'First',
                'Last',
                'Lead ID',
            ]).customerName.separator,
        ).toBe(' - ');
    });

    it('lists required fields still unmapped', () => {
        expect(missingRequired(base, ['id', 'source'])).toEqual(['source']);
    });
});
