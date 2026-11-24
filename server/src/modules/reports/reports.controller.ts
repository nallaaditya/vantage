import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    ParseUUIDPipe,
    Post,
    Put,
} from '@nestjs/common';
import { ApiNoContentResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';
import {
    CatalogDto,
    ReportBodyDto,
    ReportConfigDto,
    ReportDto,
    ReportListDto,
    ReportResultDto,
} from './reports.dto';
import { ReportsService } from './reports.service';

@ApiTags('reports')
@Controller('reports')
export class ReportsController {
    constructor(private readonly reports: ReportsService) {}

    @Get('catalog')
    @ApiOperation({ summary: 'What a report can group by, measure and draw' })
    @ZodResponse({ type: CatalogDto })
    catalog() {
        return this.reports.catalog();
    }

    @Post('preview')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Run a report description without saving it' })
    @ZodResponse({ type: ReportResultDto })
    preview(@Body() body: ReportConfigDto) {
        return this.reports.run(body);
    }

    @Get()
    @ApiOperation({ summary: 'Saved reports' })
    @ZodResponse({ type: ReportListDto })
    list() {
        return this.reports.list();
    }

    @Post()
    @ApiOperation({ summary: 'Save a report' })
    @ZodResponse({ type: ReportDto, status: 201 })
    create(@Body() body: ReportBodyDto) {
        return this.reports.create(body);
    }

    @Get(':id')
    @ApiOperation({ summary: 'One saved report' })
    @ZodResponse({ type: ReportDto })
    get(@Param('id', ParseUUIDPipe) id: string) {
        return this.reports.get(id);
    }

    @Get(':id/result')
    @ApiOperation({ summary: 'Run a saved report now' })
    @ZodResponse({ type: ReportResultDto })
    result(@Param('id', ParseUUIDPipe) id: string) {
        return this.reports.runSaved(id);
    }

    @Put(':id')
    @ApiOperation({ summary: 'Change a saved report, including whether it shows on the dashboard' })
    @ZodResponse({ type: ReportDto })
    update(@Param('id', ParseUUIDPipe) id: string, @Body() body: ReportBodyDto) {
        return this.reports.update(id, body);
    }

    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiNoContentResponse()
    @ApiOperation({ summary: 'Delete a saved report' })
    async remove(@Param('id', ParseUUIDPipe) id: string) {
        await this.reports.remove(id);
    }
}
