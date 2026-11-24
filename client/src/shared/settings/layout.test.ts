import { describe, expect, it } from 'vitest';
import { reconcile } from './layout';

const known = [
    { id: 'a', visible: true },
    { id: 'b', visible: true },
    { id: 'c', visible: true },
];

describe('reconcile', () => {
    it('keeps the saved order and visibility', () => {
        const saved = [
            { id: 'c', visible: false },
            { id: 'a', visible: true },
        ];
        expect(reconcile(saved, known)).toEqual([
            { id: 'c', visible: false },
            { id: 'a', visible: true },
            { id: 'b', visible: true },
        ]);
    });

    it('drops ids nobody knows any more and adds new ones at the end', () => {
        expect(reconcile([{ id: 'gone', visible: true }], known).map((x) => x.id)).toEqual([
            'a',
            'b',
            'c',
        ]);
        expect(reconcile([], known)).toEqual(known);
    });
});
