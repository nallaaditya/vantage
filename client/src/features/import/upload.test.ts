import { afterEach, describe, expect, it, vi } from 'vitest';
import { uploadFile } from './upload';

afterEach(() => vi.unstubAllGlobals());

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('multipart upload', () => {
    it('slices the file by the part size, PUTs each part and completes with the ETags', async () => {
        const calls: Array<{ method: string; url: string; size?: number }> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
                const url = String(input);
                const method = init?.method ?? 'GET';
                calls.push({ method, url, size: (init?.body as Blob | undefined)?.size });
                if (url.endsWith('/files/uploads')) {
                    return json({
                        id: 'u1',
                        fileName: 'a.xlsx',
                        partSizeBytes: 4,
                        parts: [
                            { partNumber: 1, url: 'https://s3/p1' },
                            { partNumber: 2, url: 'https://s3/p2' },
                            { partNumber: 3, url: 'https://s3/p3' },
                        ],
                    });
                }
                if (url.startsWith('https://s3/')) {
                    return new Response('', { headers: { ETag: `"etag-${url.slice(-1)}"` } });
                }
                return json({});
            }),
        );
        const progress: number[] = [];
        const file = new File([new Uint8Array(10)], 'a.xlsx');
        const done = await uploadFile(file, (f) => progress.push(f));

        expect(done).toEqual({ id: 'u1', fileName: 'a.xlsx' });
        const puts = calls.filter((c) => c.method === 'PUT');
        expect(puts.map((p) => p.size).sort()).toEqual([2, 4, 4]);
        const complete = calls.find((c) => c.url.endsWith('/complete'));
        expect(complete).toBeDefined();
        expect(progress.at(-1)).toBe(1);
    });

    it('cancels the upload and reports a typed error when S3 hides the ETag', async () => {
        const calls: string[] = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
                const url = String(input);
                calls.push(`${init?.method ?? 'GET'} ${url}`);
                if (url.endsWith('/files/uploads')) {
                    return json({
                        id: 'u2',
                        fileName: 'a.xlsx',
                        partSizeBytes: 100,
                        parts: [{ partNumber: 1, url: 'https://s3/p1' }],
                    });
                }
                if (url.startsWith('https://s3/')) return new Response('');
                return new Response(null, { status: 204 });
            }),
        );
        await expect(uploadFile(new File(['x'], 'a.xlsx'), () => undefined)).rejects.toMatchObject({
            code: 'UPLOAD_INCOMPLETE',
        });
        expect(calls.some((c) => c.startsWith('DELETE') && c.endsWith('/files/uploads/u2'))).toBe(
            true,
        );
    });
});
