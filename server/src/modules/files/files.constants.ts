/** S3 needs every part except the last to be at least 5 MiB. */
export const PART_SIZE_BYTES = 8 * 1024 * 1024;
export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;
export const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
