import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import compress from '@fastify/compress';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { cleanupOpenApiDoc } from 'nestjs-zod';
import { Logger } from 'nestjs-pino';
import { AppEnv } from './config/env';

export const API_PREFIX = 'api/v1';

/** Shared by main.ts and the e2e tests so tests exercise the real setup. */
export async function configureApp(app: NestFastifyApplication, env: AppEnv): Promise<void> {
    app.useLogger(app.get(Logger));
    app.setGlobalPrefix(API_PREFIX);
    app.enableShutdownHooks();
    // The default allows only GET, HEAD and POST: saving settings or reports (PUT) and deleting (DELETE)
    // would be refused by every browser on a different origin, such as Vercel talking to the API.
    app.enableCors({
        origin: env.CORS_ORIGINS,
        methods: ['GET', 'HEAD', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        credentials: false,
        maxAge: 600,
    });

    // CSP is off so Swagger UI's inline scripts work; the API serves JSON only.
    await app.register(helmet, { contentSecurityPolicy: false });
    await app.register(compress);
    await app.register(rateLimit, { max: env.RATE_LIMIT_MAX, timeWindow: '1 minute' });

    const config = new DocumentBuilder()
        .setTitle('Vantage API')
        .setDescription('Dealership performance analytics: metrics, insights, import and export.')
        .setVersion('0.1.0')
        .build();
    SwaggerModule.setup('docs', app, cleanupOpenApiDoc(SwaggerModule.createDocument(app, config)), {
        jsonDocumentUrl: 'docs-json',
    });
}
