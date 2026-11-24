import type { Mapping } from '@/shared/api/types';

export const DEFAULT_SEPARATOR = ' ';

export const usedColumns = (mapping: Mapping): Set<string> =>
    new Set(Object.values(mapping).flatMap((m) => m.columns));

/**
 * Sets the columns for one field. A column can feed only one field, so it is taken away
 * from whichever field had it before.
 */
export function setColumns(mapping: Mapping, field: string, columns: string[]): Mapping {
    const next: Mapping = {};
    for (const [key, m] of Object.entries(mapping)) {
        if (key === field) continue;
        const kept = m.columns.filter((c) => !columns.includes(c));
        if (kept.length) next[key] = { ...m, columns: kept };
    }
    if (columns.length) {
        next[field] = { columns, separator: mapping[field]?.separator ?? DEFAULT_SEPARATOR };
    }
    return next;
}

export const setSeparator = (mapping: Mapping, field: string, separator: string): Mapping =>
    mapping[field] ? { ...mapping, [field]: { ...mapping[field], separator } } : mapping;

export const missingRequired = (mapping: Mapping, required: string[]): string[] =>
    required.filter((k) => !mapping[k]?.columns.length);
