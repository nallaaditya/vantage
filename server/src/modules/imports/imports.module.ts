import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module';
import { IngestModule } from '../ingest/ingest.module';
import { JobsModule } from '../jobs/jobs.module';
import { ImportsController } from './imports.controller';
import { ImportsService } from './imports.service';

@Module({
    imports: [FilesModule, IngestModule, JobsModule],
    controllers: [ImportsController],
    providers: [ImportsService],
})
export class ImportsModule {}
