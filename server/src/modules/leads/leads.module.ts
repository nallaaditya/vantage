import { Module } from '@nestjs/common';
import { LeadsController } from './leads.controller';
import { LeadsRepository } from './leads.repository';

@Module({
    controllers: [LeadsController],
    providers: [LeadsRepository],
    exports: [LeadsRepository],
})
export class LeadsModule {}
