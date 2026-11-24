import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { Http2ServerRequest } from 'node:http2';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { loadEnv } from './config/env';

async function bootstrap(): Promise<void> {
    const env = loadEnv();
    const app = await NestFactory.create<NestFastifyApplication>(
        AppModule,
        new FastifyAdapter({
            trustProxy: true,
            bodyLimit: 1_048_576,
            genReqId: (req: IncomingMessage | Http2ServerRequest) =>
                (req.headers['x-request-id'] as string | undefined) ?? randomUUID(),
        }),
        { bufferLogs: true },
    );
    await configureApp(app, env);
    await app.listen(env.PORT, env.HOST);
}

void bootstrap();
