import { Module } from '@nestjs/common';
import { JobsModule } from '../jobs/jobs.module';
import { LeadsModule } from '../leads/leads.module';
import { ExportsController } from './exports.controller';
import { ExportsService } from './exports.service';

@Module({
    imports: [JobsModule, LeadsModule],
    controllers: [ExportsController],
    providers: [ExportsService],
})
export class ExportsModule {}
