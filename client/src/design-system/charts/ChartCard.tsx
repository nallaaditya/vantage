import type { EChartsCoreOption } from 'echarts/core';
import { Suspense, lazy, type ReactNode } from 'react';
import { Card, CardHeader } from '../components/Card';
import { Skeleton } from '../components/Skeleton';

const EChart = lazy(() => import('./EChart'));

interface ChartCardProps {
    title: ReactNode;
    subtitle?: ReactNode;
    option: EChartsCoreOption | null;
    ariaLabel: string;
    height?: number;
    action?: ReactNode;
}

/** A card with a chart in it. While the data or the chart code loads, a skeleton of the same size shows. */
export function ChartCard({
    title,
    subtitle,
    option,
    ariaLabel,
    height = 280,
    action,
}: ChartCardProps) {
    return (
        <Card>
            <CardHeader title={title} subtitle={subtitle} action={action} />
            {option ? (
                <Suspense fallback={<Skeleton className="w-full" style={{ height }} />}>
                    <EChart option={option} height={height} ariaLabel={ariaLabel} />
                </Suspense>
            ) : (
                <Skeleton className="w-full" style={{ height }} />
            )}
        </Card>
    );
}
