import {
    formatDate,
    formatDelta,
    formatMoney,
    formatMonth,
    formatNumber,
    formatPercent,
} from './format';

describe('format', () => {
    it('shows rupees in crore and lakh', () => {
        expect(formatMoney(388_760_000)).toBe('₹38.9 Cr');
        expect(formatMoney(4_500_000)).toBe('₹45 L');
        expect(formatMoney(450_000)).toBe('₹4.5 L');
        expect(formatMoney(8_500)).toBe('₹8,500');
        expect(formatMoney(3_130_141_531)).toBe('₹313 Cr');
        expect(formatMoney(-2_000_000)).toBe('-₹20 L');
    });

    it('shows a dash for missing values', () => {
        expect(formatMoney(null)).toBe('—');
        expect(formatPercent(undefined)).toBe('—');
        expect(formatDelta(null)).toBe('—');
        expect(formatNumber(null)).toBe('—');
    });

    it('formats percentages and signed changes', () => {
        expect(formatPercent(0.3137, 1)).toBe('31.4%');
        expect(formatPercent(0.12)).toBe('12%');
        expect(formatDelta(12.4)).toBe('+12.4%');
        expect(formatDelta(-3)).toBe('-3.0%');
        expect(formatDelta(0)).toBe('0.0%');
    });

    it('formats dates without shifting the day', () => {
        expect(formatDate('2025-12-31')).toBe('31 Dec 2025');
        expect(formatMonth('2025-06-01')).toBe('Jun');
    });
});
