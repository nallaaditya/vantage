import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import './i18n';
import './index.css';
import { App } from './app/App';
import { applySavedLanguage } from './shared/settings/device-settings';
import { toast } from './shared/toast/toast';

// A failed action (import, export, load) always tells the user, in their language.
applySavedLanguage();

const queryClient = new QueryClient({
    mutationCache: new MutationCache({
        onError: (err, _vars, _ctx, mutation) => {
            if (!mutation.meta?.silent) toast.error(err);
        },
    }),
    defaultOptions: { queries: { staleTime: 60_000, retry: 1, refetchOnWindowFocus: false } },
});

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <QueryClientProvider client={queryClient}>
            <BrowserRouter>
                <App />
            </BrowserRouter>
        </QueryClientProvider>
    </StrictMode>,
);
