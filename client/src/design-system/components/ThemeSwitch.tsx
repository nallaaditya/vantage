import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ThemeMode } from '@/config/enums';
import { useThemeStore } from '../theme/theme-store';

const OPTIONS: ReadonlyArray<{ mode: ThemeMode; icon: LucideIcon }> = [
    { mode: ThemeMode.Auto, icon: Monitor },
    { mode: ThemeMode.Light, icon: Sun },
    { mode: ThemeMode.Dark, icon: Moon },
];

/** Three-way switch: Auto follows the computer, Light and Dark force a theme. */
export function ThemeSwitch() {
    const { t } = useTranslation();
    const mode = useThemeStore((s) => s.mode);
    const setMode = useThemeStore((s) => s.setMode);

    return (
        <div
            role="radiogroup"
            aria-label={t('theme.label')}
            className="inline-flex rounded-md border border-line bg-surface p-0.5"
        >
            {OPTIONS.map(({ mode: m, icon: Icon }) => {
                const selected = mode === m;
                return (
                    <button
                        key={m}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={t(`theme.${m}`)}
                        title={t(`theme.${m}`)}
                        onClick={() => setMode(m)}
                        className={`grid h-8 w-8 place-items-center rounded-sm transition-colors ${
                            selected ? 'bg-accent-soft text-accent' : 'text-muted hover:text-fg'
                        }`}
                    >
                        <Icon size={16} aria-hidden />
                    </button>
                );
            })}
        </div>
    );
}
