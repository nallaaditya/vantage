import { BarChart, LineChart, PieChart, ScatterChart } from 'echarts/charts';
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { useEffect, useRef } from 'react';

// Only the parts we use are bundled. This file is loaded lazily, so charts never block first paint.
echarts.use([
    BarChart,
    LineChart,
    PieChart,
    ScatterChart,
    GridComponent,
    TooltipComponent,
    LegendComponent,
    CanvasRenderer,
]);

interface EChartProps {
    option: echarts.EChartsCoreOption;
    height?: number;
    ariaLabel: string;
}

export default function EChart({ option, height = 280, ariaLabel }: EChartProps) {
    const el = useRef<HTMLDivElement>(null);
    const chart = useRef<echarts.ECharts | null>(null);

    useEffect(() => {
        if (!el.current) return;
        const c = echarts.init(el.current);
        chart.current = c;
        const ro = new ResizeObserver(() => c.resize());
        ro.observe(el.current);
        return () => {
            ro.disconnect();
            c.dispose();
            chart.current = null;
        };
    }, []);

    useEffect(() => {
        chart.current?.setOption(option, { notMerge: true });
    }, [option]);

    return <div ref={el} role="img" aria-label={ariaLabel} style={{ height, width: '100%' }} />;
}
