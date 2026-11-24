import { Download, Menu } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BRAND } from '@/config/brand';
import { NAV_GROUP_ORDER, NAV_ITEMS, type NavItem } from '@/config/routes';
import { ThemeSwitch } from '@/design-system/components/ThemeSwitch';
import { isJobActive, useJobs, useRates } from '@/shared/api/hooks';
import { useCurrencyStore } from '@/shared/currency';
import { useApplyAppearance } from '@/shared/settings/rules';
import { useDeviceSettings } from '@/shared/settings/device-settings';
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
/** Shortcut to the Downloads centre; the dot shows while imports or exports are running. */
function DownloadsBell() {
    const { t } = useTranslation();
    const running = useJobs().data?.items.filter(isJobActive).length ?? 0;
    return (
        <Link
            to="/downloads"
            aria-label={running ? t('downloads.running', { count: running }) : t('nav.downloads')}
            className="relative grid h-9 w-9 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-fg"
        >
            <Download size={18} aria-hidden />
            {running > 0 && (
                <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-semibold text-on-accent">
                    {running}
                </span>
            )}
        </Link>
    );
}

/** Keeps the display currency and its rate in step with the saved choice and the latest rates. */
function useCurrencySync(): string {
    const chosen = useDeviceSettings((s) => s.currency);
    const rates = useRates().data;
    useEffect(() => {
        const found = rates?.items.find((i) => i.code === chosen);
        // without a rate the app keeps showing rupees rather than a wrong number
        useCurrencyStore.getState().set(found ? chosen : 'INR', found?.rate ?? 1);
    }, [chosen, rates]);
    return useCurrencyStore((s) => `${s.code}:${s.rate}`);
}

/** Phone navigation: the four main screens, and "More" for everything else. */
function MobileNav() {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const { pathname } = useLocation();
    const primary = NAV_ITEMS.filter((i) => i.primary);
    const inMore = !primary.some((i) =>
        i.path === '/' ? pathname === '/' : pathname.startsWith(i.path),
    );

    return (
        <div className="relative shrink-0 md:hidden">
            {open && (
                <>
                    <button
                        type="button"
                        aria-label={t('nav.closeMore')}
                        className="fixed inset-0 z-10 bg-fg/30"
                        onClick={() => setOpen(false)}
                    />
                    <div className="absolute inset-x-0 bottom-full z-20 max-h-[70dvh] overflow-y-auto rounded-t-lg border border-line bg-surface p-3 shadow-lg">
                        {NAV_GROUP_ORDER.map((group) => (
                            <div key={group} className="mb-3 flex flex-col gap-1">
                                <p className="px-2 text-xs font-semibold uppercase tracking-wider text-muted">
                                    {t(`nav.group.${group}`)}
                                </p>
                                {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
                                    const Icon = item.icon;
                                    return (
                                        <NavLink
                                            key={item.path}
                                            to={item.path}
                                            end={item.path === '/'}
                                            onClick={() => setOpen(false)}
                                            className={({ isActive }) =>
                                                `flex items-center gap-3 rounded-md px-3 py-2.5 ${isActive ? 'bg-accent-soft font-medium text-accent' : 'text-fg'}`
                                            }
                                        >
                                            <Icon size={18} aria-hidden />
                                            {t(item.labelKey)}
                                        </NavLink>
                                    );
                                })}
                            </div>
                        ))}
                    </div>
                </>
            )}
            <nav
                aria-label={t('nav.main')}
                className="relative z-20 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]"
            >
                {primary.map((item) => {
                    const Icon = item.icon;
                    return (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            end={item.path === '/'}
                            onClick={() => setOpen(false)}
                            className={({ isActive }) =>
                                `flex flex-col items-center gap-0.5 py-2 text-xs ${isActive ? 'text-accent' : 'text-muted'}`
                            }
                        >
                            <Icon size={20} aria-hidden />
                            {t(item.labelKey)}
                        </NavLink>
                    );
                })}
                <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpen(!open)}
                    className={`flex flex-col items-center gap-0.5 py-2 text-xs ${open || inMore ? 'text-accent' : 'text-muted'}`}
                >
                    <Menu size={20} aria-hidden />
                    {t('nav.more')}
                </button>
            </nav>
        </div>
    );
}

export function AppShell() {
    const { t } = useTranslation();
    const currencyKey = useCurrencySync();
    useApplyAppearance();

    return (
        <div className="flex h-dvh flex-col md:flex-row">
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

            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-surface px-4">
                    <div className="flex items-center gap-2 md:hidden">
                        <div className="grid h-7 w-7 place-items-center rounded-md bg-brand text-xs font-bold text-bg">
                            V
                        </div>
                        <span className="font-semibold">{BRAND.name}</span>
                    </div>
                    <p className="hidden text-muted md:block">{t(BRAND.taglineKey)}</p>
                    <div className="flex items-center gap-1">
                        <DownloadsBell />
                        <ThemeSwitch />
                    </div>
                </header>
                <main className="min-h-0 flex-1 overflow-y-auto p-4 md:p-6">
                    <Outlet key={currencyKey} />
                </main>
                <MobileNav />
            </div>
            <ToastHost />
        </div>
    );
}
