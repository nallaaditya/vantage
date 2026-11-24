import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { z } from 'zod';
import { ApiException } from '../../core/http/api-exception';
import { ErrorCode } from '../../shared/enums/error-code.enum';
import { ForecastService } from './forecast.service';

const money = z.number();
const row = z.object({
    id: z.string(),
    name: z.string(),
    runRate: money.describe('Revenue expected in the next 30 days if the recent pace holds'),
    openCount: z.number(),
    openValue: money,
    weightedPipeline: money.describe(
        'Open pipeline value, each lead weighted by its stage’s chance of delivery',
    ),
    basis: z
        .enum(['own', 'group'])
        .describe('Whether the branch’s own history or the group’s set the odds'),
    avgMonthlyTarget: money
        .nullable()
        .describe('Average monthly revenue target of the last three target months'),
    coverage: z
        .number()
        .nullable()
        .describe('Months of run-rate the weighted pipeline would cover'),
});

class ForecastDto extends createZodDto(
    z.object({
        asOf: z.string(),
        outlookDays: z.number(),
        runRateDays: z.number().describe('Days of delivered revenue the run-rate was measured on'),
        group: row,
        branches: z.array(row),
        history: z.array(z.object({ month: z.string(), revenue: money })),
        stageRates: z.array(
            z.object({
                status: z.string(),
                reached: z.number(),
                delivered: z.number(),
                rate: z
                    .number()
                    .describe('Share of settled leads that reached this stage and were delivered'),
            }),
        ),
    }),
) {}

class ForecastQueryDto extends createZodDto(
    z.object({
        asOf: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/)
            .optional(),
    }),
) {}

@ApiTags('forecast')
@Controller('forecast')
export class ForecastController {
    constructor(private readonly forecast: ForecastService) {}

    @Get()
    @ApiOperation({
        summary: 'Next-30-day outlook: run-rate and stage-weighted pipeline, per branch',
    })
    @ZodResponse({ type: ForecastDto })
    async get(@Query() q: ForecastQueryDto) {
        const res = await this.forecast.forecast(q.asOf);
        if (!res) throw new ApiException(ErrorCode.NO_DATA, 409);
        return res;
    }
}
