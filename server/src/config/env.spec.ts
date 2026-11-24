import { parseEnv } from './env';

describe('parseEnv', () => {
    it('applies defaults', () => {
        const env = parseEnv({});
        expect(env.PORT).toBe(3000);
        expect(env.AWS_REGION).toBe('ap-south-1');
        expect(env.CORS_ORIGINS).toEqual(['http://localhost:5173']);
    });

    it('splits and trims CORS origins', () => {
        const env = parseEnv({ CORS_ORIGINS: ' https://a.com , https://b.com ' });
        expect(env.CORS_ORIGINS).toEqual(['https://a.com', 'https://b.com']);
    });

    it('fails loudly on a bad value', () => {
        expect(() => parseEnv({ PORT: 'abc' })).toThrow(/Invalid environment configuration/);
        expect(() => parseEnv({ AI_PROVIDER: 'openai' })).toThrow(/AI_PROVIDER/);
    });
});
