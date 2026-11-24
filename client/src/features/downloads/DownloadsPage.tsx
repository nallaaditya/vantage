import { Download, FileDown, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/design-system/components/Button';
import { Card } from '@/design-system/components/Card';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { Skeleton } from '@/design-system/components/Skeleton';
import { isJobActive, useDeleteJob, useDownloadJobFile, useJobs } from '@/shared/api/hooks';
import { formatDateTime } from '@/shared/format';
import { jobSummary, JobStatusBadge, RunningBar } from './JobStatus';

/** Everything the app produced in the background: exports and the rejected rows of imports. */
export function DownloadsPage() {
    const { t } = useTranslation();
    const jobs = useJobs();
    const download = useDownloadJobFile();
    const remove = useDeleteJob();

    return (
        <div className="flex flex-col gap-4">
            <div>
                <h1 className="text-xl font-semibold">{t('downloads.title')}</h1>
                <p className="text-muted">{t('downloads.subtitle')}</p>
            </div>

            {jobs.isError ? (
                <ErrorState error={jobs.error} onRetry={() => jobs.refetch()} />
            ) : !jobs.data ? (
                <Skeleton className="h-40 w-full" />
            ) : jobs.data.items.length === 0 ? (
                <EmptyState
                    icon={FileDown}
                    title={t('downloads.empty')}
                    hint={t('downloads.emptyHint')}
                />
            ) : (
                <ul className="flex flex-col gap-3">
                    {jobs.data.items.map((job) => (
                        <li key={job.id}>
                            <Card className="flex flex-col gap-3">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h2 className="text-md font-semibold">
                                                {t(`downloads.type.${job.type}`)}
                                            </h2>
                                            <JobStatusBadge status={job.status} />
                                        </div>
                                        <p className="truncate text-sm text-muted">
                                            {job.type === 'import_leads' ? job.title : job.fileName}
                                        </p>
                                    </div>
                                    <div className="flex gap-2">
                                        {job.fileName && (
                                            <Button
                                                variant="primary"
                                                loading={
                                                    download.isPending &&
                                                    download.variables === job.id
                                                }
                                                onClick={() => download.mutate(job.id)}
                                            >
                                                <Download size={16} aria-hidden />
                                                {job.type === 'import_leads'
                                                    ? t('downloads.downloadRejected')
                                                    : t('downloads.download')}
                                            </Button>
                                        )}
                                        {!isJobActive(job) && (
                                            <Button
                                                variant="ghost"
                                                aria-label={t('downloads.delete')}
                                                onClick={() => remove.mutate(job.id)}
                                            >
                                                <Trash2 size={16} aria-hidden />
                                            </Button>
                                        )}
                                    </div>
                                </div>
                                {job.status === 'running' && <RunningBar />}
                                <div className="flex flex-wrap justify-between gap-2 text-sm text-muted">
                                    <span>{jobSummary(job, t)}</span>
                                    <span>
                                        {formatDateTime(job.createdAt)} ·{' '}
                                        {t('downloads.expires', {
                                            date: formatDateTime(job.expiresAt),
                                        })}
                                    </span>
                                </div>
                            </Card>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
