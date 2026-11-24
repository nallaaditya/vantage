import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';
import { AiAnswerDto, AiStatusDto, AskBodyDto, BriefingBodyDto } from './ai.dto';
import { AiService } from './ai.service';

@ApiTags('ai')
@Controller('ai')
export class AiController {
    constructor(private readonly ai: AiService) {}

    @Get('status')
    @ApiOperation({ summary: 'Is an AI provider configured?' })
    @ZodResponse({ type: AiStatusDto })
    status() {
        return this.ai.status();
    }

    @Get('models')
    @ApiOperation({ summary: 'Models each configured key can use (to fix a wrong model name)' })
    models() {
        return this.ai.models();
    }

    @Post('briefing')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary:
            'Short written briefing for the group, a branch or a rep, from computed facts only',
    })
    @ZodResponse({ type: AiAnswerDto, status: 200 })
    briefing(@Body() body: BriefingBodyDto) {
        return this.ai.briefing({ branchId: body.branchId, repId: body.repId }, body.language);
    }

    @Post('ask')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary: 'Ask a question; answered from computed facts only, figures checked afterwards',
    })
    @ZodResponse({ type: AiAnswerDto, status: 200 })
    ask(@Body() body: AskBodyDto) {
        return this.ai.ask(body.question, body.history, body.language);
    }
}
