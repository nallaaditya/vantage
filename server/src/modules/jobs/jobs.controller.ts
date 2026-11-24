import {
    Controller,
    Delete,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    ParseUUIDPipe,
} from '@nestjs/common';
import { ApiNoContentResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';
import { DownloadDto, JobDto, JobListDto } from './jobs.dto';
import { JobsService } from './jobs.service';
import { JobRow } from './jobs.types';

export function toJobDto(j: JobRow) {
    return {
        id: j.id,
        type: j.type,
        title: j.title,
        status: j.status,
        rowsDone: j.rowsDone,
        result: j.result,
        errorCode: j.errorCode,
        fileName: j.fileName,
        createdAt: j.createdAt.toISOString(),
        startedAt: j.startedAt?.toISOString() ?? null,
        finishedAt: j.finishedAt?.toISOString() ?? null,
        expiresAt: j.expiresAt.toISOString(),
    };
}

@ApiTags('jobs')
@Controller('jobs')
export class JobsController {
    constructor(private readonly jobs: JobsService) {}

    @Get()
    @ApiOperation({ summary: 'Background jobs, newest first (the Downloads centre polls this)' })
    @ZodResponse({ type: JobListDto })
    async list() {
        return { items: (await this.jobs.list()).map(toJobDto) };
    }

    @Get(':id')
    @ApiOperation({ summary: 'One job, for polling its progress' })
    @ZodResponse({ type: JobDto })
    async get(@Param('id', ParseUUIDPipe) id: string) {
        return toJobDto(await this.jobs.get(id));
    }

    @Get(':id/download')
    @ApiOperation({ summary: 'A short-lived signed URL for the job’s file' })
    @ZodResponse({ type: DownloadDto })
    download(@Param('id', ParseUUIDPipe) id: string) {
        return this.jobs.downloadUrl(id);
    }

    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Remove a finished job and its file' })
    @ApiNoContentResponse()
    remove(@Param('id', ParseUUIDPipe) id: string) {
        return this.jobs.remove(id);
    }
}
