import { create } from 'zustand';
import {
    CURRENCY_CODES,
    DEFAULT_LANGUAGE,
    isLanguage,
    type CurrencyCode,
    type LanguageCode,
} from '@/config/languages';
import { setLanguage } from '@/i18n';

/**
 * Settings that belong to one person's device and are kept in the browser: language and display currency.
 * (Theme has its own store. Settings everyone shares, such as the stale-lead threshold, live on the server.)
 */
const STORAGE_KEY = 'vantage-device-settings';

interface DeviceValues {
    language: LanguageCode;
    currency: CurrencyCode;
}

const DEFAULTS: DeviceValues = { language: DEFAULT_LANGUAGE, currency: 'INR' };

function read(): DeviceValues {
    try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<DeviceValues>;
        return {
            language: isLanguage(raw.language) ? raw.language : DEFAULTS.language,
            currency: CURRENCY_CODES.includes(raw.currency as CurrencyCode)
                ? (raw.currency as CurrencyCode)
                : DEFAULTS.currency,
        };
    } catch {
        return DEFAULTS;
    }
}

function save(values: DeviceValues): void {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(values));
    } catch {
        // storage blocked: the choice still applies for this session
    }
}

interface DeviceState extends DeviceValues {
    setLanguage: (code: LanguageCode) => void;
    setCurrency: (code: CurrencyCode) => void;
}

export const useDeviceSettings = create<DeviceState>((set, get) => ({
    ...read(),
    setLanguage: (language) => {
        void setLanguage(language);
        save({ language, currency: get().currency });
        set({ language });
    },
    setCurrency: (currency) => {
        save({ language: get().language, currency });
        set({ currency });
    },
}));

/** Applies the saved language at startup (English is already loaded). */
export function applySavedLanguage(): void {
    const { language } = useDeviceSettings.getState();
    if (language !== DEFAULT_LANGUAGE) void setLanguage(language);
}
