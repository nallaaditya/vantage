import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { MAX_UPLOAD_BYTES } from './files.constants';

export const createUploadBody = z.object({
    fileName: z.string().trim().min(1).max(200),
    sizeBytes: z.number().int().positive().max(MAX_UPLOAD_BYTES),
    contentType: z.string().trim().min(1).max(200).default('application/octet-stream'),
});
export class CreateUploadDto extends createZodDto(createUploadBody) {}

export const completeUploadBody = z.object({
    parts: z
        .array(z.object({ partNumber: z.number().int().min(1), etag: z.string().min(1) }))
        .min(1),
});
export class CompleteUploadDto extends createZodDto(completeUploadBody) {}

const uploadStatus = z.enum(['pending', 'ready', 'aborted']);

export const uploadDto = z.object({
    id: z.uuid(),
    fileName: z.string(),
    sizeBytes: z.number(),
    status: uploadStatus,
    createdAt: z.string(),
});
export class UploadDto extends createZodDto(uploadDto) {}

export const uploadTicketDto = uploadDto.extend({
    partSizeBytes: z.number(),
    /** One signed URL per part; the browser PUTs each slice of the file to its URL. */
    parts: z.array(z.object({ partNumber: z.number(), url: z.string() })),
});
export class UploadTicketDto extends createZodDto(uploadTicketDto) {}
