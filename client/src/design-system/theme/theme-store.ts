import { create } from 'zustand';
import { ThemeMode } from '@/config/enums';

const STORAGE_KEY = 'vantage-theme';

function readSaved(): ThemeMode {
    try {
        const v = localStorage.getItem(STORAGE_KEY);
        if (v === ThemeMode.Light || v === ThemeMode.Dark || v === ThemeMode.Auto) return v;
    } catch {
        // storage blocked: use the default
    }
    // Light unless the person chose otherwise, whatever the system prefers
    return ThemeMode.Light;
}

/** Auto removes the attribute so the OS preference (prefers-color-scheme) decides. */
export function applyTheme(mode: ThemeMode): void {
    const root = document.documentElement;
    if (mode === ThemeMode.Auto) root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', mode);
}

interface ThemeState {
    mode: ThemeMode;
    setMode: (mode: ThemeMode) => void;
}

export const useThemeStore = create<ThemeState>((set) => {
    const initial = readSaved();
    // set before the first paint, so the saved or default theme shows straight away
    applyTheme(initial);
    return {
        mode: initial,
        setMode: (mode) => {
            applyTheme(mode);
            try {
                localStorage.setItem(STORAGE_KEY, mode);
            } catch {
                // storage blocked: the choice still applies for this session
            }
            set({ mode });
        },
    };
});
