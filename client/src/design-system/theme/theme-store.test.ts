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

    it('auto clears the attribute and the saved value', () => {
        useThemeStore.getState().setMode(ThemeMode.Light);
        useThemeStore.getState().setMode(ThemeMode.Auto);
        expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
        expect(localStorage.getItem('vantage-theme')).toBeNull();
        expect(useThemeStore.getState().mode).toBe(ThemeMode.Auto);
    });
});
