import { Module } from '@nestjs/common';
import { MetricsModule } from '../metrics/metrics.module';
import { InsightsController } from './insights.controller';
import { InsightsRepository } from './insights.repository';
import { InsightsService } from './insights.service';

@Module({
    imports: [MetricsModule],
    controllers: [InsightsController],
    providers: [InsightsService, InsightsRepository],
    exports: [InsightsService],
})
export class InsightsModule {}
