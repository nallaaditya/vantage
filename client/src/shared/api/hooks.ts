import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiParams } from '../filters/filters';
import { api } from './client';
import type {
    Funnel,
    IngestSummary,
    Insights,
    Meta,
    Overview,
    Reps,
    WorkspaceStatus,
} from './types';

export const keys = {
    status: ['workspace-status'] as const,
    meta: ['meta'] as const,
    overview: (p: ApiParams) => ['overview', p] as const,
    funnel: (p: ApiParams) => ['funnel', p] as const,
    reps: (p: ApiParams) => ['reps', p] as const,
    insights: (p: ApiParams) => ['insights', p] as const,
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
