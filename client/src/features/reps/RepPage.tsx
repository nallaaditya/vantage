import { SearchX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLocation, useParams } from 'react-router-dom';
import { Breadcrumb } from '@/design-system/components/Breadcrumb';
import { CardHeader } from '@/design-system/components/Card';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { FunnelPanel } from '@/features/funnel/FunnelPanel';
import { OverviewBody } from '@/features/overview/OverviewBody';
import { useDashboardQuery } from '@/shared/filters/useDashboardQuery';

/** One sales officer: the same KPIs and funnel, scoped to their leads. */
export function RepPage() {
    const { t } = useTranslation();
    const { id = '' } = useParams();
    const { search } = useLocation();
    const query = useDashboardQuery({ repId: id });
    const rep = query.meta.data?.reps.find((r) => r.id === id);
    const branch = query.meta.data?.branches.find((b) => b.id === rep?.branchId);

    if (query.meta.isError)
        return <ErrorState error={query.meta.error} onRetry={() => query.meta.refetch()} />;
    if (query.meta.isSuccess && !rep) {
        return <EmptyState icon={SearchX} title={t('reps.notFound')} />;
    }

    return (
        <div className="flex flex-col gap-4">
            <div>
                <Breadcrumb
                    items={[
                        { label: t('nav.overview'), to: `/${search}` },
                        ...(branch
                            ? [{ label: branch.name, to: `/branches/${branch.id}${search}` }]
                            : []),
                        { label: rep?.name ?? id },
                    ]}
                />
                <h1 className="mt-1 text-xl font-semibold">{rep?.name ?? id}</h1>
                {branch && <p className="text-muted">{branch.name}</p>}
                <p className="text-xs text-muted">{t('reps.noTarget')}</p>
            </div>

            <OverviewBody query={query} showLeague={false} hideBranchFilter scope={{ repId: id }} />

            <section className="flex flex-col gap-2">
                <CardHeader title={t('branches.funnel')} />
                <FunnelPanel query={query} />
            </section>
        </div>
    );
}
