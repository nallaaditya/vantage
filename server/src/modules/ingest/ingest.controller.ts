import { Controller, Delete, Get, HttpCode, HttpStatus, Inject, Post } from '@nestjs/common';
import { ApiNoContentResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';
import { APP_ENV, AppEnv } from '../../config/env';
import { ConnectorRegistry } from '../../connectors/connector.registry';
import { JsonFileConnector } from '../../connectors/json-file.connector';
import { ApiException } from '../../core/http/api-exception';
import { ErrorCode } from '../../shared/enums/error-code.enum';
import { BatchListDto, ConnectorListDto, IngestSummaryDto, WorkspaceStatusDto } from './ingest.dto';
import { IngestRepository } from './ingest.repository';
import { IngestService } from './ingest.service';

@ApiTags('ingest')
@Controller('ingest')
export class IngestController {
    constructor(
        private readonly ingest: IngestService,
        private readonly repo: IngestRepository,
        private readonly connectors: ConnectorRegistry,
        @Inject(APP_ENV) private readonly env: AppEnv,
    ) {}

    @Get('status')
    @ApiOperation({ summary: 'Is there data in the workspace, and when was it last imported?' })
    @ZodResponse({ type: WorkspaceStatusDto })
    async status() {
        const [counts, batches] = await Promise.all([this.repo.counts(), this.repo.listBatches(1)]);
        const { dataAsOf, ...rest } = counts;
        return {
            hasData: counts.leads > 0,
            counts: rest,
            dataAsOf,
            lastImport: batches[0] ? toBatchDto(batches[0]) : null,
        };
    }

    @Get('connectors')
    @ApiOperation({ summary: 'Data sources that can feed the workspace' })
    @ZodResponse({ type: ConnectorListDto })
    listConnectors() {
        return { items: this.connectors.list() };
    }

    @Get('batches')
    @ApiOperation({ summary: 'Import history, newest first' })
    @ZodResponse({ type: BatchListDto })
    async batches() {
        return { items: (await this.repo.listBatches()).map(toBatchDto) };
    }

    @Post('sample')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary: 'Load the dealership dataset supplied with the assignment (safe to repeat)',
    })
    @ZodResponse({ type: IngestSummaryDto, status: 200 })
    loadSample() {
        return this.ingest.run(new JsonFileConnector(), 'dealership_data.json');
    }

    @Delete('data')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Remove all data from the workspace (demo reset)' })
    @ApiNoContentResponse()
    async reset(): Promise<void> {
        if (!this.env.ALLOW_DATA_RESET)
            throw new ApiException(ErrorCode.FORBIDDEN, HttpStatus.FORBIDDEN);
        await this.repo.reset();
    }
}

function toBatchDto(b: Awaited<ReturnType<IngestRepository['listBatches']>>[number]) {
    return {
        ...b,
        createdAt: b.createdAt.toISOString(),
        finishedAt: b.finishedAt ? b.finishedAt.toISOString() : null,
    };
}
