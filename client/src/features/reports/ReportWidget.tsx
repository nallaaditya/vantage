import { Card } from '@/design-system/components/Card';
import { useReportResult } from '@/shared/api/hooks';
import type { Report } from '@/shared/api/types';
import { ReportChart } from './ReportChart';

/** A saved report drawn on the Overview. */
export function ReportWidget({ report }: { report: Report }) {
    const result = useReportResult(report.id);
    return (
        <Card>
            <ReportChart
                title={report.name}
                subtitle={report.description ?? undefined}
                config={report.config}
                result={result.data}
            />
        </Card>
    );
}
