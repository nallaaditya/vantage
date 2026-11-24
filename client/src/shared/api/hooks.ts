import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiParams } from '../filters/filters';
import { api } from './client';
import type {
    AiAnswer,
    AiStatus,
    Batches,
    Connectors,
    FieldList,
    Forecast,
    Funnel,
    Inspect,
    Job,
    LeadList,
    Mapping,
    Preview,
    Rates,
    Settings,
    IngestSummary,
    Insights,
    Meta,
    Overview,
    Rank,
    Compare,
    Patterns,
    Report,
    ReportCatalog,
    ReportConfig,
    ReportResult,
    Reps,
    WorkspaceStatus,
} from './types';
import { toast } from '../toast/toast';

export const keys = {
    status: ['workspace-status'] as const,
    meta: ['meta'] as const,
    overview: (p: ApiParams) => ['overview', p] as const,
    funnel: (p: ApiParams) => ['funnel', p] as const,
    reps: (p: ApiParams) => ['reps', p] as const,
    insights: (p: ApiParams) => ['insights', p] as const,
    jobs: ['jobs'] as const,
    job: (id: string | undefined) => ['job', id] as const,
};

export const useWorkspaceStatus = () =>
    useQuery({
        queryKey: keys.status,
        queryFn: () => api.get<WorkspaceStatus>('/ingest/status'),
        staleTime: 0,
    });

export const useMeta = (enabled = true) =>
    useQuery({ queryKey: keys.meta, queryFn: () => api.get<Meta>('/metrics/meta'), enabled });

export const useOverview = (p: ApiParams, enabled = true) =>
    useQuery({
        queryKey: keys.overview(p),
        queryFn: () => api.get<Overview>('/metrics/overview', p),
        enabled,
    });

export const usePatterns = (p: ApiParams, enabled = true) =>
    useQuery({
        queryKey: ['patterns', p],
        queryFn: () => api.get<Patterns>('/insights/patterns', p),
        enabled,
    });

export const useReportCatalog = () =>
    useQuery({
        queryKey: ['reports', 'catalog'],
        queryFn: () => api.get<ReportCatalog>('/reports/catalog'),
        staleTime: Infinity,
    });

export const useReports = () =>
    useQuery({
        queryKey: ['reports', 'list'],
        queryFn: () => api.get<{ items: Report[] }>('/reports'),
    });

export const useReportPreview = (config: ReportConfig | null) =>
    useQuery({
        queryKey: ['reports', 'preview', config],
        queryFn: () => api.post<ReportResult>('/reports/preview', config),
        enabled: config !== null,
        placeholderData: (previous) => previous,
    });

export const useReportResult = (id: string) =>
    useQuery({
        queryKey: ['reports', 'result', id],
        queryFn: () => api.get<ReportResult>(`/reports/${id}/result`),
    });

export interface ReportInput {
    name: string;
    description: string | null;
    config: ReportConfig;
    showOnDashboard: boolean;
}

export function useSaveReport(id?: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (body: ReportInput) =>
            id ? api.put<Report>(`/reports/${id}`, body) : api.post<Report>('/reports', body),
        onSuccess: () => {
            toast.success('reports.saved');
            return qc.invalidateQueries({ queryKey: ['reports'] });
        },
    });
}

export function useDeleteReport() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => api.delete<void>(`/reports/${id}`),
        onSuccess: () => qc.invalidateQueries({ queryKey: ['reports'] }),
    });
}

export const useRank = (p: Record<string, string | undefined>, enabled = true) =>
    useQuery({
        queryKey: ['rank', p],
        queryFn: () => api.get<Rank>('/metrics/rank', p),
        enabled,
    });

export const useCompare = (p: Record<string, string | undefined>, enabled = true) =>
    useQuery({
        queryKey: ['compare', p],
        queryFn: () => api.get<Compare>('/metrics/compare', p),
        enabled,
    });

export const useFunnel = (p: ApiParams, enabled = true) =>
    useQuery({
        queryKey: keys.funnel(p),
        queryFn: () => api.get<Funnel>('/metrics/funnel', p),
        enabled,
    });

export const useReps = (p: ApiParams, enabled = true) =>
    useQuery({
        queryKey: keys.reps(p),
        queryFn: () => api.get<Reps>('/metrics/reps', p),
        enabled,
    });

export const useInsights = (p: ApiParams, limit = 12, enabled = true) =>
    useQuery({
        queryKey: keys.insights({ ...p, limit: String(limit) }),
        queryFn: () => api.get<Insights>('/insights', { ...p, limit }),
        enabled,
    });

/** Loads the assignment dataset, then refreshes everything that depends on data. */
export function useLoadSample() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: () => api.post<IngestSummary>('/ingest/sample'),
        onSuccess: () => qc.invalidateQueries(),
    });
}

export function useResetData() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: () => api.delete<void>('/ingest/data'),
        onSuccess: () => qc.invalidateQueries(),
    });
}

export const useConnectors = () =>
    useQuery({
        queryKey: ['connectors'],
        queryFn: () => api.get<Connectors>('/ingest/connectors'),
    });

export const useBatches = () =>
    useQuery({
        queryKey: ['batches'],
        queryFn: () => api.get<Batches>('/ingest/batches'),
        staleTime: 0,
    });

export const useImportFields = () =>
    useQuery({
        queryKey: ['import-fields'],
        queryFn: () => api.get<FieldList>('/imports/fields'),
        staleTime: Infinity,
    });

export const isJobActive = (j: Pick<Job, 'status'> | undefined) =>
    j?.status === 'queued' || j?.status === 'running';

/** Polls every 2 seconds while anything is queued or running, then stops. */
export const useJobs = () =>
    useQuery({
        queryKey: keys.jobs,
        queryFn: () => api.get<{ items: Job[] }>('/jobs'),
        staleTime: 0,
        refetchInterval: (q) => (q.state.data?.items.some(isJobActive) ? 2000 : false),
    });

export const useJob = (id: string | undefined) =>
    useQuery({
        queryKey: keys.job(id),
        enabled: !!id,
        queryFn: () => api.get<Job>(`/jobs/${id}`),
        staleTime: 0,
        refetchInterval: (q) => (isJobActive(q.state.data) || !q.state.data ? 1500 : false),
    });

export const useInspect = () =>
    useMutation({
        mutationFn: (uploadId: string) => api.post<Inspect>('/imports/inspect', { uploadId }),
    });

export interface ImportRequest {
    uploadId: string;
    sheet: string;
    mapping: Mapping;
}

export const usePreview = () =>
    useMutation({ mutationFn: (r: ImportRequest) => api.post<Preview>('/imports/preview', r) });

export function useStartImport() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (r: ImportRequest) => api.post<{ jobId: string }>('/imports', r),
        onSuccess: () => qc.invalidateQueries({ queryKey: keys.jobs }),
    });
}

export interface ExportRequest {
    format: 'xlsx' | 'json';
    filters: Record<string, string>;
    ids?: string[];
}

export function useStartExport() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (r: ExportRequest) => api.post<{ jobId: string }>('/exports/leads', r),
        onSuccess: () => {
            toast.success('downloads.exportStarted');
            return qc.invalidateQueries({ queryKey: keys.jobs });
        },
    });
}

export function useDeleteJob() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => api.delete<void>(`/jobs/${id}`),
        onSuccess: () => qc.invalidateQueries({ queryKey: keys.jobs }),
    });
}

/** Asks for a short-lived signed link, then lets the browser download straight from S3. */
export function useDownloadJobFile() {
    return useMutation({
        mutationFn: async (id: string) => {
            const { url } = await api.get<{ url: string }>(`/jobs/${id}/download`);
            window.location.assign(url);
        },
    });
}

export const useSettings = () =>
    useQuery({ queryKey: ['settings'], queryFn: () => api.get<Settings>('/settings') });

/** Saves account settings, then refreshes everything computed from them (stale counts, as-of date). */
export function useUpdateSettings() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (patch: Partial<Settings>) => api.put<Settings>('/settings', patch),
        onSuccess: () => {
            toast.success('settings.saved');
            return qc.invalidateQueries();
        },
    });
}

/** Puts one account setting back to its default. */
export function useResetSetting() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (key: keyof Settings) => api.post<Settings>(`/settings/reset/${key}`),
        onSuccess: () => {
            toast.success('settings.saved');
            return qc.invalidateQueries();
        },
    });
}

export const useRates = () =>
    useQuery({
        queryKey: ['rates'],
        queryFn: () => api.get<Rates>('/currency/rates'),
        staleTime: 60 * 60 * 1000,
    });

export const LEADS_PAGE_SIZE = 50;

/** Leads a page at a time; `fetchNextPage` loads the next 50 as the user scrolls. */
export const useLeads = (p: Record<string, string | undefined>, enabled = true) =>
    useInfiniteQuery({
        queryKey: ['leads', p],
        enabled,
        initialPageParam: 0,
        queryFn: ({ pageParam }) =>
            api.get<LeadList>('/leads', { ...p, offset: pageParam, limit: LEADS_PAGE_SIZE }),
        getNextPageParam: (last) =>
            last.offset + last.limit < last.total ? last.offset + last.limit : undefined,
    });

export const useForecast = (asOf: string | null | undefined, enabled = true) =>
    useQuery({
        queryKey: ['forecast', asOf ?? null],
        enabled,
        queryFn: () => api.get<Forecast>('/forecast', { asOf }),
    });

export const useAiStatus = () =>
    useQuery({
        queryKey: ['ai-status'],
        queryFn: () => api.get<AiStatus>('/ai/status'),
        staleTime: 5 * 60 * 1000,
    });

export interface BriefingRequest {
    branchId?: string;
    repId?: string;
    language: string;
}

/** A written summary, made only when asked for: each one uses the shared free-tier quota. */
export const useBriefing = () =>
    useMutation({ mutationFn: (r: BriefingRequest) => api.post<AiAnswer>('/ai/briefing', r) });

export interface AskRequest {
    question: string;
    history: Array<{ role: 'user' | 'assistant'; text: string }>;
    language: string;
}

export const useAsk = () =>
    useMutation({ mutationFn: (r: AskRequest) => api.post<AiAnswer>('/ai/ask', r) });
