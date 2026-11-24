import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';
import { LeadListDto, LeadQueryDto } from './leads.dto';
import { LeadsRepository, toLeadDto } from './leads.repository';

@ApiTags('leads')
@Controller('leads')
export class LeadsController {
    constructor(private readonly repo: LeadsRepository) {}

    @Get()
    @ApiOperation({ summary: 'Leads, filtered, sorted and paged (the explorer table)' })
    @ZodResponse({ type: LeadListDto })
    async list(@Query() q: LeadQueryDto) {
        const { sort, dir, offset, limit, ...filters } = q;
        const { items, total } = await this.repo.list(filters, sort, dir, offset, limit);
        return { items: items.map(toLeadDto), total, offset, limit };
    }
}
