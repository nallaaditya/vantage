import { vi } from 'vitest';
import { ThemeMode } from '@/config/enums';
import { useThemeStore } from './theme-store';

describe('theme store', () => {
    beforeEach(() => {
        localStorage.clear();
        document.documentElement.removeAttribute('data-theme');
    });

    it('dark sets the attribute and is remembered', () => {
        useThemeStore.getState().setMode(ThemeMode.Dark);
        expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
        expect(localStorage.getItem('vantage-theme')).toBe('dark');
    });

    it('starts light when nothing was chosen, even if the system prefers dark', async () => {
        vi.stubGlobal(
            'matchMedia',
            vi.fn(() => ({
                matches: true,
                addEventListener: vi.fn(),
                removeEventListener: vi.fn(),
            })),
        );
        vi.resetModules();
        const fresh = await import('./theme-store');
        expect(fresh.useThemeStore.getState().mode).toBe(ThemeMode.Light);
        expect(document.documentElement.getAttribute('data-theme')).toBe('light');
        vi.unstubAllGlobals();
    });

    it('applies a saved choice on load, including auto', async () => {
        localStorage.setItem('vantage-theme', 'dark');
        vi.resetModules();
        await import('./theme-store');
        expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

        localStorage.setItem('vantage-theme', 'auto');
        vi.resetModules();
        const fresh = await import('./theme-store');
        expect(fresh.useThemeStore.getState().mode).toBe(ThemeMode.Auto);
        expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
    });

    it('auto follows the system, and the choice is remembered', () => {
        useThemeStore.getState().setMode(ThemeMode.Light);
        useThemeStore.getState().setMode(ThemeMode.Auto);
        expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
        expect(localStorage.getItem('vantage-theme')).toBe('auto');
        expect(useThemeStore.getState().mode).toBe(ThemeMode.Auto);
    });
});
