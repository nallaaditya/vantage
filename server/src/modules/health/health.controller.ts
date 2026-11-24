import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiProperty, ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../../core/database/database.service';

export class HealthResponse {
    @ApiProperty({ enum: ['ok', 'degraded'], example: 'ok' }) status!: 'ok' | 'degraded';
    @ApiProperty({ enum: ['up', 'down'], example: 'up' }) database!: 'up' | 'down';
    @ApiProperty({ example: 12.5, description: 'Seconds since the server started' })
    uptimeSeconds!: number;
    @ApiProperty({ example: '2025-12-31T10:00:00.000Z' }) timestamp!: string;
}

@ApiTags('health')
@Controller('health')
export class HealthController {
    constructor(private readonly db: DatabaseService) {}

    @Get()
    @ApiOkResponse({ type: HealthResponse })
    async check(): Promise<HealthResponse> {
        const database = await this.db
            .ping()
            .then(() => 'up' as const)
            .catch(() => 'down' as const);
        return {
            status: database === 'up' ? 'ok' : 'degraded',
            database,
            uptimeSeconds: Math.round(process.uptime() * 10) / 10,
            timestamp: new Date().toISOString(),
        };
    }
}
