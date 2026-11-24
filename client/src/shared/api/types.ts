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

export type UploadTicket = S['UploadTicketDto_Output'];
export type Job = S['JobDto_Output'];
export type Inspect = S['InspectDto_Output'];
export type Preview = S['PreviewDto_Output'];
export type FieldList = S['FieldListDto_Output'];
export type Batches = S['BatchListDto_Output'];
export type Connectors = S['ConnectorListDto_Output'];
export type LeadList = S['LeadListDto_Output'];

export type Lead = LeadList['items'][number];
/** Which spreadsheet columns feed each field; several columns are joined with `separator`. */
export type Mapping = Inspect['sheets'][number]['suggested'];
export type ImportField = FieldList['fields'][number];

export type Forecast = S['ForecastDto_Output'];
export type ForecastRow = Forecast['group'];
export type AiAnswer = S['AiAnswerDto_Output'];
export type AiStatus = S['AiStatusDto_Output'];
export type Settings = S['SettingsDto_Output'];
export type Rates = S['RatesDto_Output'];

export type Patterns = S['PatternsDto_Output'];
export type Pattern = Patterns['items'][number];

export type Report = S['ReportDto_Output'];
export type ReportConfig = Report['config'];
export type ReportResult = S['ReportResultDto_Output'];
export type ReportCatalog = S['CatalogDto_Output'];

export type Rank = S['RankDto_Output'];
export type Compare = S['CompareDto_Output'];
export type RankMetric = Rank['metric'];
export type Dimension = Rank['dimension'];

export type Metric = Overview['kpis']['revenue'];
export type BranchRow = Overview['branches'][number];
export type RepRow = Reps['items'][number];
export type Insight = Insights['items'][number];
export type Health = Metric['status'];
