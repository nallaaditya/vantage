import { useEffect, useMemo, useState } from 'react';
import { useThemeStore } from '../theme/theme-store';

export interface ChartTheme {
    fg: string;
    muted: string;
    line: string;
    surface: string;
    accent: string;
    good: string;
    warn: string;
    bad: string;
    /** Eight categorical colors, distinguishable for color-blind viewers */
    palette: string[];
}

const css = (name: string): string =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Reads the design tokens at draw time, so charts follow light and dark automatically. */
export function readChartTheme(): ChartTheme {
    return {
        fg: css('--fg'),
        muted: css('--muted'),
        line: css('--line'),
        surface: css('--surface'),
        accent: css('--accent'),
        good: css('--good'),
        warn: css('--warn'),
        bad: css('--bad'),
        palette: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => css(`--c${n}`)),
    };
}

/** Re-reads the tokens when the user switches theme or the OS preference changes. */
export function useChartTheme(): ChartTheme {
    const mode = useThemeStore((s) => s.mode);
    const [tick, setTick] = useState(0);
    useEffect(() => {
        const mql = window.matchMedia('(prefers-color-scheme: dark)');
        const bump = () => setTick((t) => t + 1);
        mql.addEventListener('change', bump);
        return () => mql.removeEventListener('change', bump);
    }, []);
    return useMemo(readChartTheme, [mode, tick]);
}

/** Axis, grid and tooltip styling shared by every chart. */
export function baseOption(t: ChartTheme) {
    return {
        backgroundColor: 'transparent',
        textStyle: { color: t.muted, fontFamily: 'Inter Variable, system-ui, sans-serif' },
        color: t.palette,
        grid: { left: 8, right: 16, top: 32, bottom: 8, containLabel: true },
        tooltip: {
            backgroundColor: t.surface,
            borderColor: t.line,
            textStyle: { color: t.fg },
            confine: true,
        },
        legend: { top: 0, textStyle: { color: t.muted }, icon: 'roundRect' },
    };
}

export const axisStyle = (t: ChartTheme) => ({
    axisLine: { lineStyle: { color: t.line } },
    axisTick: { show: false },
    axisLabel: { color: t.muted },
    splitLine: { lineStyle: { color: t.line, opacity: 0.6 } },
});
