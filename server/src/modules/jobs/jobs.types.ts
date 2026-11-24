export enum JobType {
    ImportLeads = 'import_leads',
    ExportLeads = 'export_leads',
}

export enum JobStatus {
    Queued = 'queued',
    Running = 'running',
    Succeeded = 'succeeded',
    Failed = 'failed',
}

export interface JobContext {
    jobId: string;
    params: Record<string, unknown>;
    /** Tell the Downloads centre how many rows have been handled so far. */
    progress(rowsDone: number): void;
}

export interface JobOutcome {
    result?: Record<string, unknown>;
    /** A generated file the user can download from the Downloads centre. */
    file?: { key: string; name: string };
}

export type JobHandler = (ctx: JobContext) => Promise<JobOutcome>;

export interface JobRow {
    id: string;
    type: JobType;
    title: string;
    status: JobStatus;
    params: Record<string, unknown>;
    rowsDone: number;
    result: Record<string, unknown> | null;
    errorCode: string | null;
    errorDetail: string | null;
    fileKey: string | null;
    fileName: string | null;
    createdAt: Date;
    startedAt: Date | null;
    finishedAt: Date | null;
    expiresAt: Date;
}
