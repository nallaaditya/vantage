import { HttpStatus, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../../core/database/database.service';
import { ApiException } from '../../core/http/api-exception';
import { StorageService } from '../../core/storage/storage.service';
import { ErrorCode } from '../../shared/enums/error-code.enum';
import { PART_SIZE_BYTES } from './files.constants';

export interface UploadRow {
    id: string;
    fileName: string;
    contentType: string;
    sizeBytes: number;
    s3Key: string;
    s3UploadId: string;
    partCount: number;
    status: 'pending' | 'ready' | 'aborted';
    createdAt: Date;
}

const COLUMNS = `id, file_name AS "fileName", content_type AS "contentType", size_bytes AS "sizeBytes",
  s3_key AS "s3Key", s3_upload_id AS "s3UploadId", part_count AS "partCount", status,
  created_at AS "createdAt"`;

/** Signs multipart uploads. The file itself never passes through this server. */
@Injectable()
export class FilesService {
    constructor(
        private readonly db: DatabaseService,
        private readonly storage: StorageService,
    ) {}

    async create(fileName: string, sizeBytes: number, contentType: string) {
        const key = `uploads/${randomUUID()}/${fileName.replace(/[^\w.-]+/g, '_')}`;
        const partCount = Math.ceil(sizeBytes / PART_SIZE_BYTES);
        const uploadId = await this.storage.createUpload(key, contentType);
        const rows = await this.db.query<UploadRow>(
            `INSERT INTO uploads (file_name, content_type, size_bytes, s3_key, s3_upload_id, part_count, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'pending') RETURNING ${COLUMNS}`,
            [fileName, contentType, sizeBytes, key, uploadId, partCount],
        );
        const parts = await Promise.all(
            Array.from({ length: partCount }, async (_, i) => ({
                partNumber: i + 1,
                url: await this.storage.presignPart(key, uploadId, i + 1),
            })),
        );
        return { upload: rows[0], parts };
    }

    async get(id: string): Promise<UploadRow> {
        const rows = await this.db.query<UploadRow>(
            `SELECT ${COLUMNS} FROM uploads WHERE id = $1`,
            [id],
        );
        if (!rows[0]) throw new ApiException(ErrorCode.NOT_FOUND, HttpStatus.NOT_FOUND);
        return rows[0];
    }

    /** Finishes the multipart upload, then checks the stored size so a short upload is caught. */
    async complete(id: string, parts: { partNumber: number; etag: string }[]): Promise<UploadRow> {
        const up = await this.get(id);
        if (up.status === 'ready') return up;
        if (up.status === 'aborted' || parts.length !== up.partCount) {
            throw new ApiException(ErrorCode.UPLOAD_INCOMPLETE);
        }
        await this.storage.completeUpload(up.s3Key, up.s3UploadId, parts);
        if ((await this.storage.size(up.s3Key)) !== up.sizeBytes) {
            throw new ApiException(ErrorCode.UPLOAD_INCOMPLETE);
        }
        const rows = await this.db.query<UploadRow>(
            `UPDATE uploads SET status = 'ready' WHERE id = $1 RETURNING ${COLUMNS}`,
            [id],
        );
        return rows[0];
    }

    async abort(id: string): Promise<void> {
        const up = await this.get(id);
        if (up.status !== 'pending') return;
        await this.storage.abortUpload(up.s3Key, up.s3UploadId);
        await this.db.query(`UPDATE uploads SET status = 'aborted' WHERE id = $1`, [id]);
    }

    /** For jobs: the upload must exist and be fully stored. */
    async requireReady(id: string): Promise<UploadRow> {
        const up = await this.get(id);
        if (up.status !== 'ready') throw new ApiException(ErrorCode.UPLOAD_INCOMPLETE);
        return up;
    }
}
