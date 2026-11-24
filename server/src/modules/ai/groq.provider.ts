import { getJson, LlmError, LlmProvider, LlmRequest, postJson } from './llm.provider';

/** Groq serves open models over an OpenAI-compatible API, with a free tier. */
export class GroqProvider implements LlmProvider {
    readonly id = 'groq' as const;

    constructor(
        private readonly apiKey: string,
        readonly model: string,
        private readonly timeoutMs: number,
    ) {}

    async complete({ system, user, maxTokens }: LlmRequest): Promise<string> {
        const body = await postJson(
            'https://api.groq.com/openai/v1/chat/completions',
            { Authorization: `Bearer ${this.apiKey}` },
            {
                model: this.model,
                temperature: 0.2,
                max_tokens: maxTokens,
                messages: [
                    { role: 'system', content: system },
                    { role: 'user', content: user },
                ],
            },
            this.timeoutMs,
        );
        const text = (body as { choices?: Array<{ message?: { content?: string } }> }).choices?.[0]
            ?.message?.content;
        if (!text?.trim()) throw new LlmError('empty answer');
        return text.trim();
    }

    async listModels(): Promise<string[]> {
        const body = await getJson(
            'https://api.groq.com/openai/v1/models',
            { Authorization: `Bearer ${this.apiKey}` },
            this.timeoutMs,
        );
        return ((body.data as Array<{ id: string }> | undefined) ?? []).map((m) => m.id).sort();
    }
}
