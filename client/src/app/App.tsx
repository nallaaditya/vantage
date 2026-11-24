import { Route, Routes } from 'react-router-dom';
import { NAV_ITEMS } from '@/config/routes';
import { AssistantPage } from '@/features/ai/AssistantPage';
import { BranchPage } from '@/features/branches/BranchPage';
import { BranchesPage } from '@/features/branches/BranchesPage';
import { DownloadsPage } from '@/features/downloads/DownloadsPage';
import { ImportPage } from '@/features/import/ImportPage';
import { ComparePage } from '@/features/compare/ComparePage';
import { ReportBuilder } from '@/features/reports/ReportBuilder';
import { ReportsPage } from '@/features/reports/ReportsPage';
import { ForecastPage } from '@/features/forecast/ForecastPage';
import { FunnelPage } from '@/features/funnel/FunnelPage';
import { ActionsPage } from '@/features/insights/ActionsPage';
import { OverviewPage } from '@/features/overview/OverviewPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { LeadsPage } from '@/features/leads/LeadsPage';
import { RepPage } from '@/features/reps/RepPage';
import { RepsPage } from '@/features/reps/RepsPage';
import { DataGate } from './DataGate';
import { AppShell } from './layout/AppShell';
import { PlaceholderPage } from './pages/PlaceholderPage';

/** Screens that exist; the rest of the menu shows a placeholder until its phase. */
const BUILT = new Set([
    '/',
    '/actions',
    '/branches',
    '/reps',
    '/funnel',
    '/import',
    '/downloads',
    '/settings',
    '/compare',
    '/reports',
]);

export function App() {
    return (
        <Routes>
            <Route element={<AppShell />}>
                <Route element={<DataGate />}>
                    <Route index element={<OverviewPage />} />
                    <Route path="/actions" element={<ActionsPage />} />
                    <Route path="/branches" element={<BranchesPage />} />
                    <Route path="/branches/:id" element={<BranchPage />} />
                    <Route path="/reps" element={<RepsPage />} />
                    <Route path="/reps/:id" element={<RepPage />} />
                    <Route path="/funnel" element={<FunnelPage />} />
                    <Route path="/import" element={<ImportPage />} />
                    <Route path="/downloads" element={<DownloadsPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                    <Route path="/leads" element={<LeadsPage />} />
                    <Route path="/forecast" element={<ForecastPage />} />
                    <Route path="/compare" element={<ComparePage />} />
                    <Route path="/reports" element={<ReportsPage />} />
                    <Route path="/reports/new" element={<ReportBuilder />} />
                    <Route path="/reports/:id" element={<ReportBuilder />} />
                    <Route path="/assistant" element={<AssistantPage />} />
                    {NAV_ITEMS.filter((i) => !BUILT.has(i.path)).map((item) => (
                        <Route key={item.path} path={item.path} element={<PlaceholderPage />} />
                    ))}
                </Route>
                <Route path="*" element={<PlaceholderPage />} />
            </Route>
        </Routes>
    );
}
