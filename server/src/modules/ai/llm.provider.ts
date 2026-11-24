export interface LlmRequest {
    system: string;
    user: string;
    maxTokens: number;
}

/** One language model behind a plain text-in, text-out call. Providers can be swapped or chained. */
export interface LlmProvider {
    readonly id: 'groq' | 'gemini';
    readonly model: string;
    complete(req: LlmRequest): Promise<string>;
}

export class LlmError extends Error {}

export async function postJson(
    url: string,
    headers: Record<string, string>,
    body: unknown,
    timeoutMs: number,
): Promise<Record<string, unknown>> {
    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new LlmError(`HTTP ${res.status}`);
    return (await res.json()) as Record<string, unknown>;
}
