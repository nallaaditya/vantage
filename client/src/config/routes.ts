import {
    BarChart3,
    Bot,
    Download,
    FileUp,
    Filter,
    GitBranch,
    Scale,
    LayoutDashboard,
    ListChecks,
    PieChart,
    Settings,
    TrendingUp,
    Users,
    type LucideIcon,
} from 'lucide-react';
import { NavGroup } from './enums';

export interface NavItem {
    path: string;
    /** i18n key under nav.* */
    labelKey: string;
    icon: LucideIcon;
    group: NavGroup;
    /** Shown in the phone bottom bar */
    primary?: boolean;
}

export const NAV_ITEMS: readonly NavItem[] = [
    {
        path: '/actions',
        labelKey: 'nav.actions',
        icon: ListChecks,
        group: NavGroup.Intelligence,
        primary: true,
    },
    { path: '/assistant', labelKey: 'nav.assistant', icon: Bot, group: NavGroup.Intelligence },
    {
        path: '/',
        labelKey: 'nav.overview',
        icon: LayoutDashboard,
        group: NavGroup.Analytics,
        primary: true,
    },
    {
        path: '/branches',
        labelKey: 'nav.branches',
        icon: GitBranch,
        group: NavGroup.Analytics,
        primary: true,
    },
    { path: '/reps', labelKey: 'nav.reps', icon: Users, group: NavGroup.Analytics },
    { path: '/funnel', labelKey: 'nav.funnel', icon: Filter, group: NavGroup.Analytics },
    { path: '/compare', labelKey: 'nav.compare', icon: Scale, group: NavGroup.Analytics },
    { path: '/forecast', labelKey: 'nav.forecast', icon: TrendingUp, group: NavGroup.Analytics },
    { path: '/reports', labelKey: 'nav.reports', icon: PieChart, group: NavGroup.Analytics },
    { path: '/leads', labelKey: 'nav.leads', icon: BarChart3, group: NavGroup.Analytics },
    { path: '/import', labelKey: 'nav.import', icon: FileUp, group: NavGroup.Data },
    { path: '/downloads', labelKey: 'nav.downloads', icon: Download, group: NavGroup.Data },
    {
        path: '/settings',
        labelKey: 'nav.settings',
        icon: Settings,
        group: NavGroup.Settings,
        primary: true,
    },
];

export const NAV_GROUP_ORDER: readonly NavGroup[] = [
    NavGroup.Intelligence,
    NavGroup.Analytics,
    NavGroup.Data,
    NavGroup.Settings,
];
