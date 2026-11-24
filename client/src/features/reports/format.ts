import type { TFunction } from 'i18next';
import type { ReportConfig } from '@/shared/api/types';
import { formatDays, formatMoney, formatNumber, formatPercent } from '@/shared/format';

type Measure = ReportConfig['measures'][number];

/** Numbers the way they are read: rupees in crore and lakh, shares as percent, days as days. */
export function formatMeasure(m: Measure, v: number | null): string {
    if (v === null) return '–';
    if (m.field === 'dealValue') return formatMoney(v);
    if (m.field === 'daysToDeliver') return formatDays(v);
    if (m.field === 'conversion') return formatPercent(v, 1);
    return formatNumber(v);
}

/** "Sum of Deal value" for a measure, in the viewer's language. */
export function measureName(t: TFunction, m: Measure): string {
    return t('reports.measureName', {
        aggregate: t(`reports.aggregate.${m.aggregate}`),
        field: t(`reports.field.${m.field}`),
    });
}
