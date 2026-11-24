import { NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BRAND } from '@/config/brand';
import { NAV_GROUP_ORDER, NAV_ITEMS, type NavItem } from '@/config/routes';
import { ThemeSwitch } from '@/design-system/components/ThemeSwitch';
import { ToastHost } from '@/design-system/components/ToastHost';

function SideLink({ item }: { item: NavItem }) {
    const { t } = useTranslation();
    const Icon = item.icon;
    return (
        <NavLink
            to={item.path}
            end={item.path === '/'}
            title={t(item.labelKey)}
            className={({ isActive }) =>
                `flex items-center gap-3 rounded-md px-3 py-2 transition-colors md:justify-center lg:justify-start ${
                    isActive
                        ? 'bg-accent-soft font-medium text-accent'
                        : 'text-muted hover:bg-surface-2 hover:text-fg'
                }`
            }
        >
            <Icon size={18} aria-hidden className="shrink-0" />
            <span className="md:sr-only lg:not-sr-only">{t(item.labelKey)}</span>
        </NavLink>
    );
}

/**
 * Desktop: full side menu. Tablet: icon rail. Phone: bottom tab bar.
 * Menu is grouped by the three layers of the product: intelligence, analytics, data.
 */
export function AppShell() {
    const { t } = useTranslation();
    const primary = NAV_ITEMS.filter((i) => i.primary);

    return (
        <div className="flex h-full flex-col md:flex-row">
            <aside className="hidden shrink-0 flex-col gap-4 border-r border-line bg-surface p-3 md:flex md:w-16 lg:w-60">
                <div className="flex items-center gap-2 px-2 py-1 md:justify-center lg:justify-start">
                    <div className="grid h-8 w-8 place-items-center rounded-md bg-brand text-sm font-bold text-bg">
                        V
                    </div>
                    <span className="text-md font-semibold md:sr-only lg:not-sr-only">
                        {BRAND.name}
                    </span>
                </div>
                <nav
                    aria-label={t('nav.main')}
                    className="flex flex-1 flex-col gap-4 overflow-y-auto"
                >
                    {NAV_GROUP_ORDER.map((group) => (
                        <div key={group} className="flex flex-col gap-1">
                            <div className="px-3 text-xs font-semibold uppercase tracking-wider text-muted md:sr-only lg:not-sr-only">
                                {t(`nav.group.${group}`)}
                            </div>
                            {NAV_ITEMS.filter((i) => i.group === group).map((item) => (
                                <SideLink key={item.path} item={item} />
                            ))}
                        </div>
                    ))}
                </nav>
            </aside>

            <div className="flex min-w-0 flex-1 flex-col">
                <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-surface px-4">
                    <div className="flex items-center gap-2 md:hidden">
                        <div className="grid h-7 w-7 place-items-center rounded-md bg-brand text-xs font-bold text-bg">
                            V
                        </div>
                        <span className="font-semibold">{BRAND.name}</span>
                    </div>
                    <p className="hidden text-muted md:block">{t(BRAND.taglineKey)}</p>
                    <ThemeSwitch />
                </header>
                <main className="min-h-0 flex-1 overflow-y-auto p-4 md:p-6">
                    <Outlet />
                </main>
                <nav
                    aria-label={t('nav.main')}
                    className="grid shrink-0 grid-cols-4 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
                >
                    {primary.map((item) => {
                        const Icon = item.icon;
                        return (
                            <NavLink
                                key={item.path}
                                to={item.path}
                                end={item.path === '/'}
                                className={({ isActive }) =>
                                    `flex flex-col items-center gap-0.5 py-2 text-xs ${isActive ? 'text-accent' : 'text-muted'}`
                                }
                            >
                                <Icon size={20} aria-hidden />
                                {t(item.labelKey)}
                            </NavLink>
                        );
                    })}
                </nav>
            </div>
            <ToastHost />
        </div>
    );
}
