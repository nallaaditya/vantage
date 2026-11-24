import { Outlet } from 'react-router-dom';
import { ErrorState } from '@/design-system/components/ErrorState';
import { Skeleton } from '@/design-system/components/Skeleton';
import { OnboardingPage } from '@/features/onboarding/OnboardingPage';
import { useWorkspaceStatus } from '@/shared/api/hooks';

/** Analytics screens need data. With none loaded, the first-run screen shows instead. */
export function DataGate() {
    const status = useWorkspaceStatus();

    if (status.isPending) {
        return (
            <div className="flex flex-col gap-3" aria-busy>
                <Skeleton className="h-8 w-48" />
                <Skeleton className="h-24 w-full" />
            </div>
        );
    }
    if (status.isError) return <ErrorState error={status.error} onRetry={() => status.refetch()} />;
    if (!status.data.hasData) return <OnboardingPage />;
    return <Outlet />;
}
