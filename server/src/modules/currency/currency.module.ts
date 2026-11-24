import { Module } from '@nestjs/common';
import { SettingsModule } from '../settings/settings.module';
import { CurrencyController } from './currency.controller';
import { CurrencyService } from './currency.service';

@Module({
    imports: [SettingsModule],
    controllers: [CurrencyController],
    providers: [CurrencyService],
})
export class CurrencyModule {}
