import { Readable } from 'node:stream';
import {
    AbortMultipartUploadCommand,
    CompleteMultipartUploadCommand,
    CreateMultipartUploadCommand,
    DeleteObjectCommand,
    GetObjectCommand,
    HeadObjectCommand,
    S3Client,
    UploadPartCommand,
} from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { APP_ENV, AppEnv } from '../../config/env';
import { ErrorCode } from '../../shared/enums/error-code.enum';
import { ApiException } from '../http/api-exception';
import { StorageService, UploadedPart } from './storage.service';

@Injectable()
export class S3StorageService extends StorageService {
    private client?: S3Client;

    constructor(@Inject(APP_ENV) private readonly env: AppEnv) {
        super();
    }

    /** Created on first use, so the API still starts (and the dashboard works) with no bucket set. */
    private get s3(): { client: S3Client; bucket: string } {
        if (!this.env.S3_BUCKET) {
            throw new ApiException(
                ErrorCode.STORAGE_NOT_CONFIGURED,
                HttpStatus.SERVICE_UNAVAILABLE,
            );
        }
        this.client ??= new S3Client({ region: this.env.AWS_REGION });
        return { client: this.client, bucket: this.env.S3_BUCKET };
    }

    async createUpload(key: string, contentType: string): Promise<string> {
        const { client, bucket } = this.s3;
        const res = await client.send(
            new CreateMultipartUploadCommand({
                Bucket: bucket,
                Key: key,
                ContentType: contentType,
            }),
        );
        return res.UploadId as string;
    }

    presignPart(key: string, uploadId: string, partNumber: number): Promise<string> {
        const { client, bucket } = this.s3;
        return getSignedUrl(
            client,
            new UploadPartCommand({
                Bucket: bucket,
                Key: key,
                UploadId: uploadId,
                PartNumber: partNumber,
            }),
            { expiresIn: this.env.S3_PRESIGN_TTL_SECONDS },
        );
    }

    async completeUpload(key: string, uploadId: string, parts: UploadedPart[]): Promise<void> {
        const { client, bucket } = this.s3;
        await client.send(
            new CompleteMultipartUploadCommand({
                Bucket: bucket,
                Key: key,
                UploadId: uploadId,
                MultipartUpload: {
                    Parts: parts
                        .map((p) => ({ PartNumber: p.partNumber, ETag: p.etag }))
                        .sort((a, b) => a.PartNumber - b.PartNumber),
                },
            }),
        );
    }

    async abortUpload(key: string, uploadId: string): Promise<void> {
        const { client, bucket } = this.s3;
        await client.send(
            new AbortMultipartUploadCommand({ Bucket: bucket, Key: key, UploadId: uploadId }),
        );
    }

    presignDownload(key: string, fileName: string): Promise<string> {
        const { client, bucket } = this.s3;
        return getSignedUrl(
            client,
            new GetObjectCommand({
                Bucket: bucket,
                Key: key,
                ResponseContentDisposition: `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
            }),
            { expiresIn: this.env.S3_PRESIGN_TTL_SECONDS },
        );
    }

    async size(key: string): Promise<number | null> {
        const { client, bucket } = this.s3;
        try {
            const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
            return head.ContentLength ?? 0;
        } catch (err) {
            if ((err as { name?: string }).name === 'NotFound') return null;
            throw err;
        }
    }

    async read(key: string): Promise<Readable> {
        const { client, bucket } = this.s3;
        const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
        return res.Body as Readable;
    }

    async write(key: string, body: Readable, contentType: string): Promise<void> {
        const { client, bucket } = this.s3;
        await new Upload({
            client,
            params: { Bucket: bucket, Key: key, Body: body, ContentType: contentType },
            queueSize: 2,
        }).done();
    }

    async remove(key: string): Promise<void> {
        const { client, bucket } = this.s3;
        await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    }
}
