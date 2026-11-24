import { create } from 'zustand';
import { ThemeMode } from '@/config/enums';

const STORAGE_KEY = 'vantage-theme';

function readSaved(): ThemeMode {
    try {
        const v = localStorage.getItem(STORAGE_KEY);
        if (v === ThemeMode.Light || v === ThemeMode.Dark) return v;
    } catch {
        // storage blocked: fall back to auto
    }
    return ThemeMode.Auto;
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

export const useThemeStore = create<ThemeState>((set) => ({
    mode: readSaved(),
    setMode: (mode) => {
        applyTheme(mode);
        try {
            if (mode === ThemeMode.Auto) localStorage.removeItem(STORAGE_KEY);
            else localStorage.setItem(STORAGE_KEY, mode);
        } catch {
            // storage blocked: the choice still applies for this session
        }
        set({ mode });
    },
}));
