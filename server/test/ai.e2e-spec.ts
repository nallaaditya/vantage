import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { DatabaseService } from '../src/core/database/database.service';
import { createTestApp } from './support/test-app';

const api = '/api/v1';
const realFetch = global.fetch;

interface Call {
    url: string;
    body: {
        messages?: Array<{ content: string }>;
        systemInstruction?: { parts: Array<{ text: string }> };
    };
}

/** Plays the AI providers: `respond` decides what each URL answers. */
function fakeProviders(respond: (url: string, n: number) => unknown): Call[] {
    const calls: Call[] = [];
    global.fetch = jest.fn(async (input: string | URL, init?: RequestInit) => {
        const url = String(input);
        calls.push({ url, body: JSON.parse(String(init?.body)) });
        const out = respond(url, calls.length);
        if (out === 'fail') return new Response('nope', { status: 500 });
        return new Response(JSON.stringify(out), { status: 200 });
    }) as typeof fetch;
    return calls;
}

const groqSays = (text: string) => ({ choices: [{ message: { content: text } }] });
const geminiSays = (text: string) => ({ candidates: [{ content: { parts: [{ text }] } }] });

async function appWith(env: Record<string, string>): Promise<NestFastifyApplication> {
    for (const k of ['GROQ_API_KEY', 'GEMINI_API_KEY', 'AI_PROVIDER', 'AI_RATE_LIMIT_PER_MIN'])
        delete process.env[k];
    Object.assign(process.env, env);
    return createTestApp();
}

describe('AI (e2e)', () => {
    let app: NestFastifyApplication;
    afterEach(async () => {
        global.fetch = realFetch;
        await app?.close();
    });

    const http = () => request(app.getHttpServer());

    it('says it is not configured and refuses cleanly without a key', async () => {
        app = await appWith({});
        expect((await http().get(`${api}/ai/status`).expect(200)).body).toEqual({
            configured: false,
            provider: null,
            model: null,
        });
        const res = await http().post(`${api}/ai/briefing`).send({}).expect(503);
        expect(res.body.error.code).toBe('AI_NOT_CONFIGURED');
    });

    it('sends only computed facts (never customer data), checks the answer and caches it', async () => {
        app = await appWith({ GROQ_API_KEY: 'test-key' });
        await http().delete(`${api}/ingest/data`).expect(204);
        await http().post(`${api}/ingest/sample`).expect(200);
        const calls = fakeProviders(() =>
            groqSays('Lakeside Toyota converts 7.6% against 31.4%. Recover 23 more sales.'),
        );

        const first = await http()
            .post(`${api}/ai/briefing`)
            .send({ branchId: 'B3', language: 'en' })
            .expect(200);
        expect(first.body).toMatchObject({ provider: 'groq', cached: false, asOf: '2025-12-31' });
        expect(first.body.unverified).toEqual(['23']); // 7.6% and 31.4% are in the facts, 23 is not
        expect(first.body.basedOn).toEqual(expect.arrayContaining(['group', 'funnel', 'actions']));

        const system = calls[0].body.messages![0].content;
        expect(system).toContain('Lakeside Toyota');
        expect(system).toContain('7.6%');
        expect(system).toContain('Write in English');
        expect(calls[0].body.messages![1].content).toContain('branch Lakeside Toyota');

        const db = app.get(DatabaseService);
        const customers = await db.query<{ name: string; phone: string }>(
            'SELECT customer_name AS name, phone FROM leads WHERE phone IS NOT NULL LIMIT 40',
        );
        for (const c of customers) {
            expect(system).not.toContain(c.name);
            expect(system).not.toContain(c.phone);
        }

        const again = await http()
            .post(`${api}/ai/briefing`)
            .send({ branchId: 'B3', language: 'en' })
            .expect(200);
        expect(again.body.cached).toBe(true);
        expect(calls).toHaveLength(1);
    });

    it('answers questions in the chosen language and passes the conversation', async () => {
        app = await appWith({ GROQ_API_KEY: 'test-key' });
        await http().post(`${api}/ingest/sample`).expect(200);
        const calls = fakeProviders(() => groqSays('Lakeside Toyota.'));
        await http()
            .post(`${api}/ai/ask`)
            .send({
                question: 'Which branch needs help?',
                language: 'hi',
                history: [{ role: 'user', text: 'Hello' }],
            })
            .expect(200);
        expect(calls[0].body.messages![0].content).toContain('Write in Hindi');
        expect(calls[0].body.messages![1].content).toContain('CEO: Hello');
        expect(calls[0].body.messages![1].content).toContain('Question: Which branch needs help?');
        await http().post(`${api}/ai/ask`).send({ question: 'x' }).expect(400);
    });

    it('falls back to Gemini when Groq fails, and reports when both fail', async () => {
        app = await appWith({ GROQ_API_KEY: 'a', GEMINI_API_KEY: 'b' });
        await http().post(`${api}/ingest/sample`).expect(200);
        const calls = fakeProviders((url) =>
            url.includes('groq') ? 'fail' : geminiSays('From Gemini.'),
        );
        const ok = await http()
            .post(`${api}/ai/ask`)
            .send({ question: 'How are we doing?' })
            .expect(200);
        expect(ok.body.provider).toBe('gemini');
        expect(calls.map((c) => new URL(c.url).hostname)).toEqual([
            'api.groq.com',
            'generativelanguage.googleapis.com',
        ]);

        fakeProviders(() => 'fail');
        const down = await http().post(`${api}/ai/ask`).send({ question: 'And now?' }).expect(502);
        expect(down.body.error.code).toBe('AI_UNAVAILABLE');
    });

    it('limits how many model calls can be made per minute', async () => {
        app = await appWith({ GROQ_API_KEY: 'a', AI_RATE_LIMIT_PER_MIN: '2' });
        await http().post(`${api}/ingest/sample`).expect(200);
        fakeProviders(() => groqSays('ok'));
        await http().post(`${api}/ai/ask`).send({ question: 'first question' }).expect(200);
        await http().post(`${api}/ai/ask`).send({ question: 'second question' }).expect(200);
        const res = await http()
            .post(`${api}/ai/ask`)
            .send({ question: 'third question' })
            .expect(429);
        expect(res.body.error.code).toBe('RATE_LIMITED');
        // a repeat of a cached question costs no model call
        await http().post(`${api}/ai/ask`).send({ question: 'second question' }).expect(200);
    });
});
