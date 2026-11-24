import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { DEFAULT_LANGUAGE, isLanguage, type LanguageCode } from '@/config/languages';
import en from './locales/en.json';

/** English ships with the app; every other language is fetched the first time it is chosen. */
const loaders = import.meta.glob<Record<string, unknown>>(
    ['./locales/*.json', '!./locales/en.json'],
    {
        import: 'default',
    },
);

void i18n.use(initReactI18next).init({
    resources: { en: { translation: en } },
    lng: DEFAULT_LANGUAGE,
    fallbackLng: DEFAULT_LANGUAGE,
    interpolation: { escapeValue: false },
});

export async function setLanguage(code: LanguageCode): Promise<void> {
    const load = loaders[`./locales/${code}.json`];
    if (load && !i18n.hasResourceBundle(code, 'translation')) {
        i18n.addResourceBundle(code, 'translation', await load());
    }
    await i18n.changeLanguage(
        isLanguage(code) && (load || code === 'en') ? code : DEFAULT_LANGUAGE,
    );
    document.documentElement.lang = i18n.language;
}

export default i18n;
