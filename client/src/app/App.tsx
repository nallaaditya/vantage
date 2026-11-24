import { Route, Routes } from 'react-router-dom';
import { NAV_ITEMS } from '@/config/routes';
import { AppShell } from './layout/AppShell';
import { PlaceholderPage } from './pages/PlaceholderPage';

export function App() {
    return (
        <Routes>
            <Route element={<AppShell />}>
                {NAV_ITEMS.map((item) => (
                    <Route
                        key={item.path}
                        index={item.path === '/'}
                        path={item.path === '/' ? undefined : item.path}
                        element={<PlaceholderPage />}
                    />
                ))}
                <Route path="*" element={<PlaceholderPage />} />
            </Route>
        </Routes>
    );
}
