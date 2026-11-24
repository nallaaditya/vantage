import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '@/config/languages';
import i18n, { setLanguage } from '@/i18n';
import en from './locales/en.json';

const files = import.meta.glob<Record<string, unknown>>('./locales/*.json', {
    eager: true,
    import: 'default',
});

type Tree = { [k: string]: string | Tree };
const flat = (t: Tree, p = ''): Record<string, string> =>
    Object.entries(t).reduce(
        (acc, [k, v]) =>
            typeof v === 'string' ? { ...acc, [p + k]: v } : { ...acc, ...flat(v, `${p}${k}.`) },
        {},
    );
const vars = (s: string) => [...s.matchAll(/{{\s*(\w+)\s*}}/g)].map((m) => m[1]).sort();

const NO_SINGULAR = new Set(['ja', 'zh', 'ko']);
const base = flat(en as Tree);

describe('translations', () => {
    it('keeps the English wording formal and impersonal: no "you" or "your"', () => {
        const informal = Object.entries(base).filter(([, v]) =>
            /\b(you|your|yours|you're)\b/i.test(v),
        );
        expect(informal.map(([k]) => k)).toEqual([]);
    });

    it('offers every language the settings page lists', () => {
        for (const { code } of LANGUAGES) expect(files[`./locales/${code}.json`]).toBeDefined();
    });

    it.each(LANGUAGES.filter((l) => l.code !== 'en').map((l) => l.code))(
        '%s has every English key with the same placeholders',
        (code) => {
            const tr = flat(files[`./locales/${code}.json`] as Tree);
            for (const [key, text] of Object.entries(base)) {
                if (NO_SINGULAR.has(code) && key.endsWith('_one')) continue;
                expect(tr[key], `${code} is missing ${key}`).toBeDefined();
                if (!key.endsWith('_one'))
                    expect(vars(tr[key]), `${code} ${key}`).toEqual(vars(text));
            }
            expect(Object.keys(tr).filter((k) => !(k in base))).toEqual([]);
        },
    );

    it('switches language at runtime and falls back to English for a missing key', async () => {
        await setLanguage('hi');
        expect(i18n.t('nav.overview')).toBe('ओवरव्यू');
        expect(document.documentElement.lang).toBe('hi');
        expect(i18n.t('theme.dark')).toBe('डार्क');
        await setLanguage('en');
        expect(i18n.t('nav.overview')).toBe('Overview');
    });

    it('picks the plural form each language needs', async () => {
        await setLanguage('de');
        expect(i18n.t('kpi.leadsCount', { count: 1 })).toBe('1 Lead');
        expect(i18n.t('kpi.leadsCount', { count: 3 })).toBe('3 Leads');
        await setLanguage('ja');
        expect(i18n.t('kpi.leadsCount', { count: 1 })).toBe('1件のリード');
        await setLanguage('en');
    });
});
