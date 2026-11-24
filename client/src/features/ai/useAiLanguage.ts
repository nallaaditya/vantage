import { useTranslation } from 'react-i18next';
import { isLanguage } from '@/config/languages';

/** The language the answer is written in: the one the app is showing. */
export function useAiLanguage(): string {
    const { i18n } = useTranslation();
    return isLanguage(i18n.language) ? i18n.language : 'en';
}
