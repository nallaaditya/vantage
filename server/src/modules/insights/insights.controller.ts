import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';
import { InsightsDto, InsightsQueryDto } from './insights.dto';
import { InsightsService } from './insights.service';

@ApiTags('insights')
@Controller('insights')
export class InsightsController {
    constructor(private readonly insights: InsightsService) {}

    @Get()
    @ApiOperation({
        summary:
            'Ranked actions: what needs attention, who owns it and how many rupees are at stake',
    })
    @ZodResponse({ type: InsightsDto })
    list(@Query() query: InsightsQueryDto) {
        return this.insights.list(query);
    }
}
