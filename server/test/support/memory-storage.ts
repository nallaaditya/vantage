import { PassThrough, Readable } from 'node:stream';
import { StorageService, UploadedPart } from '../../src/core/storage/storage.service';

/** Stands in for S3 in tests. `seed` plays the part of the browser PUTting the file. */
export class MemoryStorage extends StorageService {
    readonly files = new Map<string, Buffer>();

    seed(key: string, data: Buffer): void {
        this.files.set(key, data);
    }

    createUpload(): Promise<string> {
        return Promise.resolve('memory-upload');
    }
    presignPart(key: string, _id: string, part: number): Promise<string> {
        return Promise.resolve(`memory://${key}?part=${part}`);
    }
    completeUpload(_key: string, _id: string, _parts: UploadedPart[]): Promise<void> {
        return Promise.resolve();
    }
    abortUpload(): Promise<void> {
        return Promise.resolve();
    }
    presignDownload(key: string, fileName: string): Promise<string> {
        return Promise.resolve(`memory://${key}?download=${encodeURIComponent(fileName)}`);
    }
    size(key: string): Promise<number | null> {
        return Promise.resolve(this.files.get(key)?.length ?? null);
    }
    read(key: string): Promise<Readable> {
        const data = this.files.get(key);
        if (!data) return Promise.reject(new Error(`no object ${key}`));
        return Promise.resolve(Readable.from([data]));
    }
    async write(key: string, body: Readable): Promise<void> {
        const chunks: Buffer[] = [];
        const sink = new PassThrough();
        sink.on('data', (c: Buffer) => chunks.push(c));
        await new Promise<void>((resolve, reject) => {
            body.on('error', reject);
            sink.on('end', resolve);
            sink.on('error', reject);
            body.pipe(sink);
        });
        this.files.set(key, Buffer.concat(chunks));
    }
    remove(key: string): Promise<void> {
        this.files.delete(key);
        return Promise.resolve();
    }
}
