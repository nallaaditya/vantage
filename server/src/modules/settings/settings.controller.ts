import { Body, Controller, Get, Param, Post, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { z } from 'zod';
import { settingsPatchSchema, settingsSchema, settingsShape } from './settings.registry';
import { SettingsService } from './settings.service';

class SettingsDto extends createZodDto(settingsSchema) {}
class SettingsPatchDto extends createZodDto(settingsPatchSchema) {}
class ResetParamDto extends createZodDto(
    z.object({ key: z.enum(Object.keys(settingsShape) as [string, ...string[]]) }),
) {}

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

    @Post('reset/:key')
    @ApiOperation({ summary: 'Put one setting back to its default' })
    @ZodResponse({ type: SettingsDto })
    reset(@Param() params: ResetParamDto) {
        return this.settings.reset(params.key as keyof typeof settingsShape);
    }
}
