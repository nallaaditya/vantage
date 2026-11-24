import { ApiError, api } from '@/shared/api/client';
import type { UploadTicket } from '@/shared/api/types';

const PARALLEL_PARTS = 3;
const MAX_BYTES = 100 * 1024 * 1024;
export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export const isXlsx = (f: File) => /\.xlsx$/i.test(f.name);
export const isTooLarge = (f: File) => f.size > MAX_BYTES;

async function putPart(url: string, body: Blob): Promise<string> {
    let lastError: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            const res = await fetch(url, { method: 'PUT', body });
            const etag = res.headers.get('ETag');
            if (res.ok && etag) return etag;
            lastError = new Error(
                res.ok
                    ? 'S3 did not expose the ETag header (check bucket CORS)'
                    : `S3 ${res.status}`,
            );
        } catch (err) {
            lastError = err;
        }
    }
    throw lastError;
}

/**
 * Sends a file straight to S3 in parts using signed URLs, so it never passes through the API.
 * `onProgress` receives 0..1. Anything that fails cancels the upload and throws a typed ApiError.
 */
export async function uploadFile(
    file: File,
    onProgress: (fraction: number) => void,
): Promise<{ id: string; fileName: string }> {
    const ticket = await api.post<UploadTicket>('/files/uploads', {
        fileName: file.name,
        sizeBytes: file.size,
        contentType: file.type || XLSX_MIME,
    });
    const etags = new Map<number, string>();
    let sent = 0;
    const queue = [...ticket.parts];

    const worker = async () => {
        for (let part = queue.shift(); part; part = queue.shift()) {
            const start = (part.partNumber - 1) * ticket.partSizeBytes;
            const slice = file.slice(start, Math.min(start + ticket.partSizeBytes, file.size));
            etags.set(part.partNumber, await putPart(part.url, slice));
            sent += slice.size;
            onProgress(sent / file.size);
        }
    };

    try {
        await Promise.all(Array.from({ length: PARALLEL_PARTS }, worker));
        await api.post(`/files/uploads/${ticket.id}/complete`, {
            parts: [...etags].map(([partNumber, etag]) => ({ partNumber, etag })),
        });
    } catch (err) {
        await api.delete(`/files/uploads/${ticket.id}`).catch(() => undefined);
        throw err instanceof ApiError
            ? err
            : new ApiError(0, 'UPLOAD_INCOMPLETE', 'errors.UPLOAD_INCOMPLETE');
    }
    return { id: ticket.id, fileName: ticket.fileName };
}
