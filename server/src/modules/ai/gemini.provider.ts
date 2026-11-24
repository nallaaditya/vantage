import { getJson, LlmError, LlmProvider, LlmRequest, postJson } from './llm.provider';

/** Google Gemini through the REST API; the key travels in a header, never in the URL. */
export class GeminiProvider implements LlmProvider {
    readonly id = 'gemini' as const;

    constructor(
        private readonly apiKey: string,
        readonly model: string,
        private readonly timeoutMs: number,
    ) {}

    async complete({ system, user, maxTokens }: LlmRequest): Promise<string> {
        const body = await postJson(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`,
            { 'x-goog-api-key': this.apiKey },
            {
                systemInstruction: { parts: [{ text: system }] },
                contents: [{ role: 'user', parts: [{ text: user }] }],
                generationConfig: { temperature: 0.2, maxOutputTokens: maxTokens },
            },
            this.timeoutMs,
        );
        const candidate = (
            body as {
                candidates?: Array<{
                    finishReason?: string;
                    content?: { parts?: Array<{ text?: string }> };
                }>;
            }
        ).candidates?.[0];
        if (candidate?.finishReason === 'MAX_TOKENS') {
            throw new LlmError('answer cut off at the token limit');
        }
        const parts = candidate?.content?.parts;
        const text = parts?.map((p) => p.text ?? '').join('');
        if (!text?.trim()) throw new LlmError('empty answer');
        return text.trim();
    }

    async listModels(): Promise<string[]> {
        const body = await getJson(
            'https://generativelanguage.googleapis.com/v1beta/models?pageSize=200',
            { 'x-goog-api-key': this.apiKey },
            this.timeoutMs,
        );
        const models =
            (body.models as
                Array<{ name: string; supportedGenerationMethods?: string[] }> | undefined) ?? [];
        return models
            .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
            .map((m) => m.name.replace(/^models\//, ''))
            .sort();
    }
}
