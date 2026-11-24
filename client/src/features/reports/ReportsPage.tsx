import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '@/design-system/components/Badge';
import { Button } from '@/design-system/components/Button';
import { Card } from '@/design-system/components/Card';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { Skeleton } from '@/design-system/components/Skeleton';
import { PieChart } from 'lucide-react';
import { useDeleteReport, useReportResult, useReports, useSaveReport } from '@/shared/api/hooks';
import type { Report } from '@/shared/api/types';
import { ReportChart } from './ReportChart';

function ReportRow({ report }: { report: Report }) {
    const { t } = useTranslation();
    const save = useSaveReport(report.id);
    const del = useDeleteReport();
    const result = useReportResult(report.id);

    return (
        <Card className="flex flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                    <h2 className="truncate text-md font-semibold">{report.name}</h2>
                    {report.description && (
                        <p className="text-sm text-muted">{report.description}</p>
                    )}
                    <div className="mt-1 flex flex-wrap gap-1">
                        <Badge>{t(`reports.chartType.${report.config.chart}`)}</Badge>
                        <Badge tone="accent">
                            {t(`reports.dimension.${report.config.dimension}`)}
                        </Badge>
                        {report.showOnDashboard && (
                            <Badge tone="good">{t('reports.onDashboard')}</Badge>
                        )}
                    </div>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button
                        loading={save.isPending}
                        onClick={() =>
                            save.mutate({
                                name: report.name,
                                description: report.description,
                                config: report.config,
                                showOnDashboard: !report.showOnDashboard,
                            })
                        }
                    >
                        {report.showOnDashboard
                            ? t('reports.hideFromDashboard')
                            : t('reports.showOnDashboard')}
                    </Button>
                    <Link
                        to={`/reports/${report.id}`}
                        className="inline-flex h-9 items-center gap-1 rounded-md border border-line px-3 text-sm"
                    >
                        <Pencil size={14} aria-hidden /> {t('reports.editShort')}
                    </Link>
                    <Button
                        loading={del.isPending}
                        onClick={() => {
                            if (window.confirm(t('reports.confirmDelete', { name: report.name })))
                                del.mutate(report.id);
                        }}
                    >
                        <Trash2 size={14} aria-hidden /> {t('reports.delete')}
                    </Button>
                </div>
            </div>
            <ReportChart
                title={report.name}
                config={report.config}
                result={result.data}
                height={220}
            />
        </Card>
    );
}

/** Saved reports, each runnable in place, with a switch for whether it appears on the Overview. */
export function ReportsPage() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const reports = useReports();

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h1 className="text-xl font-semibold">{t('reports.title')}</h1>
                    <p className="text-muted">{t('reports.subtitle')}</p>
                </div>
                <Button variant="primary" onClick={() => navigate('/reports/new')}>
                    <Plus size={16} aria-hidden /> {t('reports.new')}
                </Button>
            </div>
            {reports.isError ? (
                <ErrorState error={reports.error} onRetry={() => reports.refetch()} />
            ) : !reports.data ? (
                <Skeleton className="h-48 w-full" />
            ) : reports.data.items.length === 0 ? (
                <EmptyState
                    icon={PieChart}
                    title={t('reports.empty')}
                    action={
                        <Button variant="primary" onClick={() => navigate('/reports/new')}>
                            {t('reports.new')}
                        </Button>
                    }
                />
            ) : (
                <div className="grid gap-4 xl:grid-cols-2">
                    {reports.data.items.map((r) => (
                        <ReportRow key={r.id} report={r} />
                    ))}
                </div>
            )}
        </div>
    );
}
