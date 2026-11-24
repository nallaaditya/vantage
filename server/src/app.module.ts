import { Inject, Module } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { ZodSerializerInterceptor, ZodValidationPipe } from 'nestjs-zod';
import { LoggerModule } from 'nestjs-pino';
import { ConfigModule } from './config/config.module';
import { APP_ENV, AppEnv } from './config/env';
import { DatabaseModule } from './core/database/database.module';
import { StorageModule } from './core/storage/storage.module';
import { AllExceptionsFilter } from './core/http/all-exceptions.filter';
import { AiModule } from './modules/ai/ai.module';
import { CurrencyModule } from './modules/currency/currency.module';
import { ExportsModule } from './modules/exports/exports.module';
import { FilesModule } from './modules/files/files.module';
import { ForecastModule } from './modules/forecast/forecast.module';
import { HealthModule } from './modules/health/health.module';
import { ImportsModule } from './modules/imports/imports.module';
import { IngestModule } from './modules/ingest/ingest.module';
import { InsightsModule } from './modules/insights/insights.module';
import { JobsModule } from './modules/jobs/jobs.module';
import { LeadsModule } from './modules/leads/leads.module';
import { MetricsModule } from './modules/metrics/metrics.module';
import { ReportsModule } from './modules/reports/reports.module';
import { SettingsModule } from './modules/settings/settings.module';

@Module({
    imports: [
        ConfigModule,
        DatabaseModule,
        StorageModule,
        LoggerModule.forRootAsync({
            inject: [APP_ENV],
            useFactory: (env: AppEnv) => ({
                pinoHttp: {
                    level: env.LOG_LEVEL,
                    redact: ['req.headers.authorization', 'req.headers.cookie'],
                    transport:
                        env.NODE_ENV === 'development'
                            ? { target: 'pino-pretty', options: { singleLine: true } }
                            : undefined,
                },
            }),
        }),
        HealthModule,
        FilesModule,
        JobsModule,
        ImportsModule,
        LeadsModule,
        ExportsModule,
        SettingsModule,
        ReportsModule,
        CurrencyModule,
        ForecastModule,
        AiModule,
        IngestModule,
        MetricsModule,
        InsightsModule,
    ],
    providers: [
        { provide: APP_FILTER, useClass: AllExceptionsFilter },
        { provide: APP_PIPE, useClass: ZodValidationPipe },
        { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
    ],
})
export class AppModule {
    constructor(@Inject(APP_ENV) _env: AppEnv) {}
}
