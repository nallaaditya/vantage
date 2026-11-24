import { useTranslation } from 'react-i18next';
import { formatMoney, formatNumber } from './format';

/** Source codes from the data (walk_in) become readable words; unknown codes show as they are. */
export function useSourceLabel(): (code: string) => string {
    const { t } = useTranslation();
    return (code) => t(`source.${code}`, { defaultValue: code });
}

const MONEY_PARAMS = new Set(['revenue', 'target', 'value']);

/** Prepares API numbers for a translated sentence: money in crore/lakh, other numbers localised. */
export function formatParams(
    params: Record<string, string | number>,
): Record<string, string | number> {
    const out: Record<string, string | number> = {};
    for (const [k, v] of Object.entries(params)) {
        // `count` stays a number so i18next can pick the singular or plural sentence
        if (typeof v !== 'number' || k === 'count') out[k] = v;
        else out[k] = MONEY_PARAMS.has(k) ? formatMoney(v) : formatNumber(v, 1, true);
    }
    return out;
}
