import { z } from 'zod';

/** One place that reads and checks every setting. Invalid config stops the server at startup. */
const csv = z
    .string()
    .default('')
    .transform((v) =>
        v
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
    );

export const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().default('0.0.0.0'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    LOG_LEVEL: z
        .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
        .default('info'),
    CORS_ORIGINS: csv.default(['http://localhost:5173']),
    DATABASE_URL: z.string().default('postgresql://vantage:vantage@localhost:5432/vantage'),
    DB_POOL_MAX: z.coerce.number().int().min(1).max(50).default(10),
    DB_CONNECT_TIMEOUT_MS: z.coerce.number().int().min(1000).default(10_000),
    AUTO_MIGRATE: z
        .enum(['true', 'false'])
        .default('true')
        .transform((v) => v === 'true'),
    ALLOW_DATA_RESET: z
        .enum(['true', 'false'])
        .default('true')
        .transform((v) => v === 'true'),
    RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(300),
    AWS_REGION: z.string().default('ap-south-1'),
    S3_BUCKET: z.string().optional(),
    S3_PRESIGN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
    AI_PROVIDER: z.enum(['groq', 'gemini']).default('groq'),
    GROQ_API_KEY: z.string().optional(),
    GEMINI_API_KEY: z.string().optional(),
    GROQ_MODEL: z.string().default('llama-3.3-70b-versatile'),
    GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
    AI_TIMEOUT_MS: z.coerce.number().int().min(1000).default(25_000),
    /** Requests to the AI endpoints per minute, all users together, to protect the free-tier quota */
    AI_RATE_LIMIT_PER_MIN: z.coerce.number().int().min(1).default(20),
});

export type AppEnv = z.infer<typeof envSchema>;

export const APP_ENV = Symbol('APP_ENV');

export function parseEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
    const result = envSchema.safeParse(source);
    if (!result.success) {
        const lines = result.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
        throw new Error(`Invalid environment configuration:\n${lines.join('\n')}`);
    }
    return result.data;
}

/** Loads server/.env when present (Node 22 built-in), then validates. */
export function loadEnv(): AppEnv {
    try {
        process.loadEnvFile();
    } catch {
        // no .env file: values come from the real environment (EC2, CI)
    }
    return parseEnv();
}
