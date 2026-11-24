import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { settingsPatchSchema, settingsSchema } from './settings.registry';
import { SettingsService } from './settings.service';

class SettingsDto extends createZodDto(settingsSchema) {}
class SettingsPatchDto extends createZodDto(settingsPatchSchema) {}

@ApiTags('settings')
@Controller('settings')
export class SettingsController {
    constructor(private readonly settings: SettingsService) {}

    @Get()
    @ApiOperation({ summary: 'Account settings shared by everyone in the workspace' })
    @ZodResponse({ type: SettingsDto })
    get() {
        return this.settings.get();
    }

    @Put()
    @ApiOperation({ summary: 'Change one or more account settings' })
    @ZodResponse({ type: SettingsDto })
    update(@Body() body: SettingsPatchDto) {
        return this.settings.update(body);
    }
}
