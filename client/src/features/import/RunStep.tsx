import { CheckCircle2, XCircle } from 'lucide-react';
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@/design-system/components/Button';
import { Card } from '@/design-system/components/Card';
import { useDownloadJobFile, useJob } from '@/shared/api/hooks';
import { formatNumber } from '@/shared/format';
import { RunningBar } from '../downloads/JobStatus';

/** Follows the import job until it ends, then shows what was saved and offers the rejected rows. */
export function RunStep({ jobId, onAnother }: { jobId: string; onAnother: () => void }) {
    const { t } = useTranslation();
    const qc = useQueryClient();
    const job = useJob(jobId).data;
    const download = useDownloadJobFile();
    const status = job?.status;

    // the dashboards read the new rows only after their cached answers are dropped
    useEffect(() => {
        if (status === 'succeeded') void qc.invalidateQueries();
    }, [status, qc]);

    if (!job || job.status === 'queued' || job.status === 'running') {
        return (
            <Card className="flex flex-col gap-3" role="status">
                <h2 className="text-md font-semibold">{t('import.run.working')}</h2>
                <RunningBar />
                <p className="text-sm text-muted">
                    {t('downloads.progress', { count: job?.rowsDone ?? 0 })}
                </p>
                <p className="text-sm text-muted">{t('import.run.leaveHint')}</p>
            </Card>
        );
    }

    if (job.status === 'failed') {
        return (
            <Card className="flex flex-col items-start gap-3" role="alert">
                <XCircle className="text-bad" aria-hidden />
                <h2 className="text-md font-semibold">{t('import.run.failed')}</h2>
                <p className="text-muted">{t(`errors.${job.errorCode ?? 'INTERNAL_ERROR'}`)}</p>
                <Button onClick={onAnother}>{t('import.run.another')}</Button>
            </Card>
        );
    }

    const r = job.result as Record<string, number>;
    return (
        <Card className="flex flex-col items-start gap-3" role="status">
            <CheckCircle2 className="text-good" aria-hidden />
            <h2 className="text-md font-semibold">{t('import.run.done')}</h2>
            <p>
                {t('import.run.saved', {
                    count: r.rowsSaved,
                    formatted: formatNumber(r.rowsSaved),
                })}
            </p>
            {r.rowsRejected > 0 && (
                <p className="text-bad">
                    {t('import.run.rejected', {
                        count: r.rowsRejected,
                        formatted: formatNumber(r.rowsRejected),
                    })}
                </p>
            )}
            <div className="flex flex-wrap gap-2">
                {job.fileName && (
                    <Button
                        variant="primary"
                        loading={download.isPending}
                        onClick={() => download.mutate(job.id)}
                    >
                        {t('downloads.downloadRejected')}
                    </Button>
                )}
                <Link
                    to="/"
                    className="inline-flex h-9 items-center rounded-md border border-line px-3 text-sm font-medium hover:bg-surface-2"
                >
                    {t('import.run.viewDashboard')}
                </Link>
                <Button onClick={onAnother}>{t('import.run.another')}</Button>
            </div>
        </Card>
    );
}
