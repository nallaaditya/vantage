import { Module } from '@nestjs/common';
import { SettingsModule } from '../settings/settings.module';
import { MetricsController } from './metrics.controller';
import { MetricsRepository } from './metrics.repository';
import { MetricsService } from './metrics.service';

@Module({
    imports: [SettingsModule],
    controllers: [MetricsController],
    providers: [MetricsService, MetricsRepository],
    exports: [MetricsService, MetricsRepository],
})
export class MetricsModule {}
