import { Module } from '@nestjs/common';
import { ConnectorRegistry } from '../../connectors/connector.registry';
import { IngestController } from './ingest.controller';
import { IngestRepository } from './ingest.repository';
import { IngestService } from './ingest.service';

@Module({
    controllers: [IngestController],
    providers: [IngestService, IngestRepository, ConnectorRegistry],
    exports: [IngestService, IngestRepository],
})
export class IngestModule {}
