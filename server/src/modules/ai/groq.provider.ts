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
                // open reasoning models think first; keep that short so the answer gets the tokens
                ...(/gpt-oss/i.test(this.model) ? { reasoning_effort: 'low' } : {}),
                messages: [
                    { role: 'system', content: system },
                    { role: 'user', content: user },
                ],
            },
            this.timeoutMs,
        );
        const choice = (
            body as {
                choices?: Array<{ message?: { content?: string }; finish_reason?: string }>;
            }
        ).choices?.[0];
        // a cut-off answer is worse than none: fail so the other provider can try
        if (choice?.finish_reason === 'length')
            throw new LlmError('answer cut off at the token limit');
        const text = choice?.message?.content;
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
