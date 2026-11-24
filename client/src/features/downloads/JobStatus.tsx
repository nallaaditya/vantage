import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Badge, type Tone } from '@/design-system/components/Badge';
import type { Job } from '@/shared/api/types';
import { formatNumber } from '@/shared/format';

const TONE: Record<Job['status'], Tone> = {
    queued: 'neutral',
    running: 'info',
    succeeded: 'good',
    failed: 'bad',
};

export const JobStatusBadge = ({ status }: { status: Job['status'] }) => {
    const { t } = useTranslation();
    return <Badge tone={TONE[status]}>{t(`downloads.status.${status}`)}</Badge>;
};

/** One line saying what the job did, or how far it has got. */
export function jobSummary(job: Job, t: TFunction): string {
    const r = job.result as Record<string, number> | null;
    if (job.status === 'failed') return t(`errors.${job.errorCode ?? 'INTERNAL_ERROR'}`);
    if (job.status === 'queued') return t('downloads.status.queued');
    if (job.status !== 'succeeded') return t('downloads.progress', { count: job.rowsDone });
    if (job.type === 'import_leads') {
        return t('downloads.importResult', {
            saved: formatNumber(r?.rowsSaved ?? 0),
            rejected: formatNumber(r?.rowsRejected ?? 0),
        });
    }
    return t('downloads.exportResult', { count: r?.rows ?? 0 });
}

/** An indeterminate bar while running: row totals are not known when a file is streamed. */
export function RunningBar() {
    return (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2" aria-hidden>
            <div className="h-full w-1/3 animate-pulse rounded-full bg-accent" />
        </div>
    );
}
