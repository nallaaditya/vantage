import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';
import { ExportBodyDto, ExportStartedDto } from './exports.dto';
import { ExportsService } from './exports.service';

@ApiTags('exports')
@Controller('exports')
export class ExportsController {
    constructor(private readonly exports: ExportsService) {}

    @Post('leads')
    @ApiOperation({ summary: 'Export leads to Excel or JSON as a background job' })
    @ZodResponse({ type: ExportStartedDto, status: 201 })
    async leads(@Body() body: ExportBodyDto) {
        return { jobId: await this.exports.start(body) };
    }
}
