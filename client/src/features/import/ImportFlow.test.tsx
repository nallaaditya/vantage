import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '@/i18n';
import { MappingStep } from './MappingStep';
import type { ImportField, Inspect } from '@/shared/api/types';
import { renderApp } from '@/test/utils';

const sheet: Inspect['sheets'][number] = {
    name: 'Leads',
    headers: ['Lead ID', 'First', 'Last', 'Stage'],
    sample: [['L1', 'Asha', 'Rao', 'New']],
    suggested: {},
};
const fields: ImportField[] = [
    { key: 'id', type: 'text', required: true, concat: false },
    { key: 'customerName', type: 'text', required: true, concat: true },
    { key: 'status', type: 'status', required: true, concat: false },
];

function setup(mapping = {}) {
    const onMapping = vi.fn();
    const onNext = vi.fn();
    renderApp(
        <MappingStep
            inspect={{ fileName: 'a.xlsx', sheets: [sheet] }}
            sheet={sheet}
            fields={fields}
            mapping={mapping}
            loading={false}
            onSheet={vi.fn()}
            onMapping={onMapping}
            onBack={vi.fn()}
            onNext={onNext}
        />,
    );
    return { onMapping, onNext };
}

describe('mapping step', () => {
    it('blocks continuing until every required field is matched and says which are missing', () => {
        setup({ id: { columns: ['Lead ID'], separator: ' ' } });
        expect(screen.getByRole('button', { name: /review rows/i })).toBeDisabled();
        expect(screen.getByText(/still to match: customer name, status/i)).toBeInTheDocument();
    });

    it('joins two columns into one field, shows an example, and offers only unused columns', () => {
        const mapping = {
            id: { columns: ['Lead ID'], separator: ' ' },
            customerName: { columns: ['First', 'Last'], separator: ' ' },
            status: { columns: ['Stage'], separator: ' ' },
        };
        const { onNext } = setup(mapping);
        expect(screen.getByText('Asha Rao')).toBeInTheDocument();
        const add = screen.getByLabelText(/customer name: add another column/i);
        expect(
            within(add)
                .queryAllByRole('option')
                .map((o) => o.textContent),
        ).toEqual(['Choose a column']);
        fireEvent.click(screen.getByRole('button', { name: /review rows/i }));
        expect(onNext).toHaveBeenCalled();
    });

    it('moves a column to the field chosen', () => {
        const { onMapping } = setup({});
        fireEvent.change(screen.getByLabelText('Lead ID'), { target: { value: 'Lead ID' } });
        expect(onMapping).toHaveBeenCalledWith({ id: { columns: ['Lead ID'], separator: ' ' } });
    });
});
