import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';
import {
    ImportBodyDto,
    InspectBodyDto,
    InspectDto,
    FieldListDto,
    PreviewDto,
    StartedDto,
    fieldList,
} from './imports.dto';
import { ImportsService } from './imports.service';

@ApiTags('imports')
@Controller('imports')
export class ImportsController {
    constructor(private readonly imports: ImportsService) {}

    @Get('fields')
    @ApiOperation({ summary: 'Fields a lead spreadsheet can fill, and which are required' })
    @ZodResponse({ type: FieldListDto })
    fields() {
        return fieldList();
    }

    @Post('inspect')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary: 'Read an uploaded workbook: sheets, headers, first rows and a suggested mapping',
    })
    @ZodResponse({ type: InspectDto, status: 200 })
    inspect(@Body() body: InspectBodyDto) {
        return this.imports.inspect(body.uploadId);
    }

    @Post('preview')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Dry run the mapping over the first rows' })
    @ZodResponse({ type: PreviewDto, status: 200 })
    preview(@Body() body: ImportBodyDto) {
        return this.imports.preview(body.uploadId, body.sheet, body.mapping);
    }

    @Post()
    @ApiOperation({ summary: 'Start the import as a background job' })
    @ZodResponse({ type: StartedDto, status: 201 })
    async start(@Body() body: ImportBodyDto) {
        return { jobId: await this.imports.start(body.uploadId, body.sheet, body.mapping) };
    }
}
