import { create } from 'zustand';
import type { CurrencyCode } from '@/config/languages';

/**
 * The display currency and its rate (units per rupee). Kept outside React so plain formatting
 * functions can read it; the app shell remounts the screen when it changes.
 */
interface CurrencyState {
    code: CurrencyCode;
    rate: number;
    set: (code: CurrencyCode, rate: number) => void;
}

export const useCurrencyStore = create<CurrencyState>((set) => ({
    code: 'INR',
    rate: 1,
    set: (code, rate) => set({ code, rate }),
}));
