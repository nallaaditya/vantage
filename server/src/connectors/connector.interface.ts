import { EntityType } from './record-schemas';

/** One row from a source, mapped to our field names but not yet validated. */
export interface SourceRow {
    entity: EntityType;
    /** Where the row came from (id, or sheet row number) so a rejected row can be traced. */
    ref: string;
    data: unknown;
}

/**
 * A data source. Rows are yielded one at a time so large files never sit fully in memory.
 * Implementations: JSON file today; Excel (streaming), CSV and ERP REST next.
 */
export interface DataConnector {
    readonly id: string;
    read(): AsyncIterable<SourceRow>;
}

export interface ConnectorInfo {
    id: string;
    /** i18n key under connectors.* */
    labelKey: string;
    available: boolean;
}
