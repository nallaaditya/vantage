/** Languages the app is translated into. Each has a file in i18n/locales and is named in its own script. */
export const LANGUAGES = [
    { code: 'en', label: 'English' },
    { code: 'hi', label: 'हिन्दी' },
    { code: 'ja', label: '日本語' },
    { code: 'de', label: 'Deutsch' },
    { code: 'zh', label: '中文' },
    { code: 'fr', label: 'Français' },
    { code: 'ko', label: '한국어' },
    { code: 'es', label: 'Español' },
] as const;

export type LanguageCode = (typeof LANGUAGES)[number]['code'];
export const DEFAULT_LANGUAGE: LanguageCode = 'en';

export const isLanguage = (v: unknown): v is LanguageCode => LANGUAGES.some((l) => l.code === v);

/** Money can be shown in any of these; amounts are stored in rupees and converted for display. */
export const CURRENCY_CODES = ['INR', 'USD', 'EUR', 'GBP', 'JPY', 'CNY', 'KRW', 'AED'] as const;
export type CurrencyCode = (typeof CURRENCY_CODES)[number];
