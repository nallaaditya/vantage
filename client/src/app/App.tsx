import { Route, Routes } from 'react-router-dom';
import { NAV_ITEMS } from '@/config/routes';
import { OverviewPage } from '@/features/overview/OverviewPage';
import { DataGate } from './DataGate';
import { AppShell } from './layout/AppShell';
import { PlaceholderPage } from './pages/PlaceholderPage';

export function App() {
    return (
        <Routes>
            <Route element={<AppShell />}>
                <Route element={<DataGate />}>
                    <Route index element={<OverviewPage />} />
                    {NAV_ITEMS.filter((i) => i.path !== '/').map((item) => (
                        <Route key={item.path} path={item.path} element={<PlaceholderPage />} />
                    ))}
                </Route>
                <Route path="*" element={<PlaceholderPage />} />
            </Route>
        </Routes>
    );
}
