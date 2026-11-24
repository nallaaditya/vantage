import { Module } from '@nestjs/common';
import { ForecastModule } from '../forecast/forecast.module';
import { InsightsModule } from '../insights/insights.module';
import { SettingsModule } from '../settings/settings.module';
import { MetricsModule } from '../metrics/metrics.module';
import { AiController } from './ai.controller';
import { FactsBuilder } from './ai.facts';
import { AiService } from './ai.service';

@Module({
    imports: [MetricsModule, InsightsModule, ForecastModule, SettingsModule],
    controllers: [AiController],
    providers: [AiService, FactsBuilder],
})
export class AiModule {}
