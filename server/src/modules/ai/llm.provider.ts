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
    /** Model names this key can use with generateContent or chat completions. */
    listModels(): Promise<string[]>;
}

export class LlmError extends Error {}

/** "HTTP 404 The model x does not exist": the status plus the provider's own short reason (never the request). */
async function failure(res: Response): Promise<string> {
    const body = (await res.json().catch(() => null)) as {
        error?: { message?: string } | string;
    } | null;
    const msg = typeof body?.error === 'string' ? body.error : body?.error?.message;
    return `HTTP ${res.status}${msg ? ` ${msg.slice(0, 200)}` : ''}`;
}

export async function getJson(
    url: string,
    headers: Record<string, string>,
    timeoutMs: number,
): Promise<Record<string, unknown>> {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) throw new LlmError(await failure(res));
    return (await res.json()) as Record<string, unknown>;
}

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
    if (!res.ok) throw new LlmError(await failure(res));
    return (await res.json()) as Record<string, unknown>;
}
