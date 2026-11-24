import { SearchX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLocation, useParams } from 'react-router-dom';
import { Breadcrumb } from '@/design-system/components/Breadcrumb';
import { CardHeader } from '@/design-system/components/Card';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { FunnelPanel } from '@/features/funnel/FunnelPanel';
import { OverviewBody } from '@/features/overview/OverviewBody';
import { RepsTable } from '@/features/reps/RepsTable';
import { useReps } from '@/shared/api/hooks';
import { useDashboardQuery } from '@/shared/filters/useDashboardQuery';

/** One branch: its KPIs and trend, the reps in it, and where its leads drop out. */
export function BranchPage() {
    const { t } = useTranslation();
    const { id = '' } = useParams();
    const { search } = useLocation();
    const query = useDashboardQuery({ branchId: id });
    const reps = useReps(query.params, query.ready);
    const branch = query.meta.data?.branches.find((b) => b.id === id);

    if (query.meta.isError)
        return <ErrorState error={query.meta.error} onRetry={() => query.meta.refetch()} />;
    if (query.meta.isSuccess && !branch) {
        return <EmptyState icon={SearchX} title={t('branches.notFound')} />;
    }

    return (
        <div className="flex flex-col gap-4">
            <div>
                <Breadcrumb
                    items={[
                        { label: t('nav.overview'), to: `/${search}` },
                        { label: t('nav.branches'), to: `/branches${search}` },
                        { label: branch?.name ?? id },
                    ]}
                />
                <h1 className="mt-1 text-xl font-semibold">{branch?.name ?? id}</h1>
                {branch && <p className="text-muted">{branch.city}</p>}
            </div>

            <OverviewBody
                query={query}
                showLeague={false}
                hideBranchFilter
                scope={{ branchId: id }}
            />

            <section className="flex flex-col gap-2">
                <CardHeader title={t('branches.reps')} subtitle={t('branches.repsSub')} />
                {reps.isError ? (
                    <ErrorState error={reps.error} onRetry={() => reps.refetch()} />
                ) : (
                    <RepsTable reps={reps.data} showBranch={false} />
                )}
            </section>

            <section className="flex flex-col gap-2">
                <CardHeader title={t('branches.funnel')} />
                <FunnelPanel query={query} />
            </section>
        </div>
    );
}
