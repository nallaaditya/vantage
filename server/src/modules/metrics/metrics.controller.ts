import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';
import {
    CompareDto,
    CompareQueryDto,
    FunnelDto,
    MetaDto,
    MetricsQueryDto,
    OverviewDto,
    RankDto,
    RankQueryDto,
    RepsDto,
} from './metrics.dto';
import { MetricsService } from './metrics.service';

@ApiTags('metrics')
@Controller('metrics')
export class MetricsController {
    constructor(private readonly metrics: MetricsService) {}

    @Get('meta')
    @ApiOperation({
        summary: 'Values for the filter bar: branches, reps, sources, models, date bounds',
    })
    @ZodResponse({ type: MetaDto })
    meta() {
        return this.metrics.meta();
    }

    @Get('overview')
    @ApiOperation({
        summary: 'Headline KPIs, trend, branch league and the one-line story',
        description:
            'Also serves branch and rep drill-down: pass branchId or repId to scope every number to it.',
    })
    @ZodResponse({ type: OverviewDto })
    overview(@Query() query: MetricsQueryDto) {
        return this.metrics.overview(query);
    }

    @Get('reps')
    @ApiOperation({ summary: 'Sales officers ranked by revenue, with conversion and stale leads' })
    @ZodResponse({ type: RepsDto })
    reps(@Query() query: MetricsQueryDto) {
        return this.metrics.reps(query);
    }

    @Get('funnel')
    @ApiOperation({ summary: 'Stage-by-stage funnel and why leads were lost' })
    @ZodResponse({ type: FunnelDto })
    funnel(@Query() query: MetricsQueryDto) {
        return this.metrics.funnel(query);
    }

    @Get('rank')
    @ApiOperation({
        summary: 'Branches, reps, sources or models ranked on one measure, best first',
        description: 'Powers leaderboards and top / bottom performer views.',
    })
    @ZodResponse({ type: RankDto })
    rank(@Query() query: RankQueryDto) {
        return this.metrics.rank(query);
    }

    @Get('compare')
    @ApiOperation({
        summary: 'One measure for two periods side by side',
        description:
            'Any two periods: this month against last month, this year against last year. Periods with no data come back as null.',
    })
    @ZodResponse({ type: CompareDto })
    compare(@Query() query: CompareQueryDto) {
        return this.metrics.compare(query);
    }
}
