import type { components } from './schema';

/** Response shapes, generated from the server's Swagger document (pnpm --filter client gen:api). */
type S = components['schemas'];

export type Overview = S['OverviewDto_Output'];
export type Funnel = S['FunnelDto_Output'];
export type Reps = S['RepsDto_Output'];
export type Insights = S['InsightsDto_Output'];
export type Meta = S['MetaDto_Output'];
export type WorkspaceStatus = S['WorkspaceStatusDto_Output'];
export type IngestSummary = S['IngestSummaryDto_Output'];

export type Metric = Overview['kpis']['revenue'];
export type BranchRow = Overview['branches'][number];
export type RepRow = Reps['items'][number];
export type Insight = Insights['items'][number];
export type Health = Metric['status'];
