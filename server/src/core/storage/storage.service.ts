import { Readable } from 'node:stream';

export interface UploadedPart {
    partNumber: number;
    etag: string;
}

/**
 * File storage. The browser sends big files straight to S3 with signed links (the API only signs),
 * and background jobs read and write files through this same interface.
 * Abstract so tests can swap in memory without touching AWS.
 */
export abstract class StorageService {
    /** Starts a multipart upload and returns its id. */
    abstract createUpload(key: string, contentType: string): Promise<string>;
    /** A time-limited URL the browser PUTs one part to. */
    abstract presignPart(key: string, uploadId: string, partNumber: number): Promise<string>;
    abstract completeUpload(key: string, uploadId: string, parts: UploadedPart[]): Promise<void>;
    abstract abortUpload(key: string, uploadId: string): Promise<void>;
    /** A time-limited URL that downloads the file under `fileName`. */
    abstract presignDownload(key: string, fileName: string): Promise<string>;
    /** Size in bytes, or null when the object does not exist. */
    abstract size(key: string): Promise<number | null>;
    abstract read(key: string): Promise<Readable>;
    /** Streams `body` to storage as a multipart upload (used for generated files). */
    abstract write(key: string, body: Readable, contentType: string): Promise<void>;
    abstract remove(key: string): Promise<void>;
}
