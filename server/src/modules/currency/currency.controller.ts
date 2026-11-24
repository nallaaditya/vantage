import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { z } from 'zod';
import { CurrencyService } from './currency.service';

class RatesDto extends createZodDto(
    z.object({
        base: z.literal('INR'),
        date: z.string().nullable().describe('Day the live rates are for'),
        source: z.string().nullable(),
        items: z.array(
            z.object({
                code: z.string(),
                rate: z.number().describe('Units of this currency per 1 rupee'),
                overridden: z.boolean().describe('True when a manual rate from Settings is used'),
            }),
        ),
    }),
) {}

@ApiTags('currency')
@Controller('currency')
export class CurrencyController {
    constructor(private readonly currency: CurrencyService) {}

    @Get('rates')
    @ApiOperation({
        summary: 'Exchange rates from rupees (live, cached 12 hours, manual overrides applied)',
    })
    @ZodResponse({ type: RatesDto })
    rates() {
        return this.currency.rates();
    }
}
