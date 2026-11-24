const BASE_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const API_PREFIX = '/api/v1';

/** Every failure from the API (or the network) arrives as this, so screens handle one shape. */
export class ApiError extends Error {
    constructor(
        readonly status: number,
        readonly code: string,
        /** i18n key, e.g. errors.NOT_FOUND */
        readonly messageKey: string,
        readonly requestId?: string,
        readonly details?: unknown,
    ) {
        super(code);
        this.name = 'ApiError';
    }
}

type Params = Record<string, string | number | undefined | null>;

function toQuery(params?: Params): string {
    if (!params) return '';
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
    }
    const s = q.toString();
    return s ? `?${s}` : '';
}

async function request<T>(
    method: string,
    path: string,
    params?: Params,
    body?: unknown,
): Promise<T> {
    let res: Response;
    try {
        res = await fetch(`${BASE_URL}${API_PREFIX}${path}${toQuery(params)}`, {
            method,
            headers:
                body === undefined
                    ? { Accept: 'application/json' }
                    : { Accept: 'application/json', 'Content-Type': 'application/json' },
            body: body === undefined ? undefined : JSON.stringify(body),
        });
    } catch {
        throw new ApiError(0, 'NETWORK_ERROR', 'errors.NETWORK_ERROR');
    }
    if (res.status === 204) return undefined as T;

    const payload: unknown = await res.json().catch(() => null);
    if (!res.ok) {
        const e = (payload as { error?: Record<string, unknown> } | null)?.error;
        throw new ApiError(
            res.status,
            String(e?.code ?? 'INTERNAL_ERROR'),
            String(e?.messageKey ?? 'errors.INTERNAL_ERROR'),
            e?.requestId ? String(e.requestId) : undefined,
            e?.details,
        );
    }
    return payload as T;
}

export const api = {
    get: <T>(path: string, params?: Params) => request<T>('GET', path, params),
    post: <T>(path: string, body?: unknown) => request<T>('POST', path, undefined, body),
    put: <T>(path: string, body?: unknown) => request<T>('PUT', path, undefined, body),
    delete: <T>(path: string) => request<T>('DELETE', path),
};
