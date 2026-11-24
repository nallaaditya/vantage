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
} from '@nestjs/common';
import { ApiNoContentResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';
import { CompleteUploadDto, CreateUploadDto, UploadDto, UploadTicketDto } from './files.dto';
import { FilesService, UploadRow } from './files.service';
import { PART_SIZE_BYTES } from './files.constants';

const toDto = (u: UploadRow) => ({
    id: u.id,
    fileName: u.fileName,
    sizeBytes: u.sizeBytes,
    status: u.status,
    createdAt: u.createdAt.toISOString(),
});

@ApiTags('files')
@Controller('files/uploads')
export class FilesController {
    constructor(private readonly files: FilesService) {}

    @Post()
    @ApiOperation({ summary: 'Start a multipart upload and get one signed URL per part' })
    @ZodResponse({ type: UploadTicketDto, status: 201 })
    async create(@Body() body: CreateUploadDto) {
        const { upload, parts } = await this.files.create(
            body.fileName,
            body.sizeBytes,
            body.contentType,
        );
        return { ...toDto(upload), partSizeBytes: PART_SIZE_BYTES, parts };
    }

    @Get(':id')
    @ApiOperation({ summary: 'Upload status' })
    @ZodResponse({ type: UploadDto })
    async get(@Param('id', ParseUUIDPipe) id: string) {
        return toDto(await this.files.get(id));
    }

    @Post(':id/complete')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Finish the upload with the ETag of every part' })
    @ZodResponse({ type: UploadDto, status: 200 })
    async complete(@Param('id', ParseUUIDPipe) id: string, @Body() body: CompleteUploadDto) {
        return toDto(await this.files.complete(id, body.parts));
    }

    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Cancel an unfinished upload' })
    @ApiNoContentResponse()
    abort(@Param('id', ParseUUIDPipe) id: string) {
        return this.files.abort(id);
    }
}
