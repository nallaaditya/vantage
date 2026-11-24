import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';
import { MetricsQueryDto } from '../metrics/metrics.dto';
import { InsightsDto, InsightsQueryDto, PatternsDto } from './insights.dto';
import { PatternsService } from './patterns.service';
import { InsightsService } from './insights.service';

@ApiTags('insights')
@Controller('insights')
export class InsightsController {
    constructor(
        private readonly insights: InsightsService,
        private readonly patternsService: PatternsService,
    ) {}

    @Get()
    @ApiOperation({
        summary:
            'Ranked actions: what needs attention, who owns it and how many rupees are at stake',
    })
    @ZodResponse({ type: InsightsDto })
    list(@Query() query: InsightsQueryDto) {
        return this.insights.list(query);
    }

    @Get('patterns')
    @ApiOperation({
        summary: 'What keeps repeating in the history, how many past deals show it, and what to do',
    })
    @ZodResponse({ type: PatternsDto })
    patterns(@Query() query: MetricsQueryDto) {
        return this.patternsService.list(query);
    }
}
