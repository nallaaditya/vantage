import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../../core/database/database.service';
import { DataConnector } from '../../connectors/connector.interface';
import { ENTITY_ORDER, ENTITY_SCHEMAS, EntityType } from '../../connectors/record-schemas';
import { IngestRepository } from './ingest.repository';

export const BATCH_SIZE = 500;
const MAX_STORED_ERRORS = 100;

export interface RowError {
    entity: EntityType;
    ref: string;
    message: string;
}

export interface IngestSummary {
    batchId: string;
    source: string;
    status: 'succeeded' | 'failed';
    rowsOk: number;
    rowsRejected: number;
    perEntity: Record<EntityType, { ok: number; rejected: number }>;
    errors: RowError[];
}

interface Pending {
    ref: string;
    data: never;
}

/**
 * Loads rows from any connector: validate each row, save good rows in batches, keep the bad rows
 * with the reason. A failing batch is retried row by row so one bad row never blocks the rest.
 */
@Injectable()
export class IngestService {
    private readonly logger = new Logger(IngestService.name);

    constructor(
        private readonly db: DatabaseService,
        private readonly repo: IngestRepository,
    ) {}

    async run(connector: DataConnector, filename: string | null = null): Promise<IngestSummary> {
        const batchId = await this.repo.createBatch(connector.id, filename);
        const perEntity = Object.fromEntries(
            ENTITY_ORDER.map((e) => [e, { ok: 0, rejected: 0 }]),
        ) as IngestSummary['perEntity'];
        const errors: RowError[] = [];
        const reject = (entity: EntityType, ref: string, message: string) => {
            perEntity[entity].rejected++;
            if (errors.length < MAX_STORED_ERRORS) errors.push({ entity, ref, message });
        };

        let current: EntityType | null = null;
        let pending: Pending[] = [];

        const flush = async () => {
            if (!current || !pending.length) return;
            const entity = current;
            const rows = pending;
            pending = [];
            try {
                await this.db.transaction((c) =>
                    this.repo.write(
                        c,
                        entity,
                        rows.map((r) => r.data),
                        batchId,
                    ),
                );
                perEntity[entity].ok += rows.length;
            } catch {
                for (const row of rows) {
                    try {
                        await this.db.transaction((c) =>
                            this.repo.write(c, entity, [row.data], batchId),
                        );
                        perEntity[entity].ok++;
                    } catch (err) {
                        reject(entity, row.ref, (err as Error).message);
                    }
                }
            }
        };

        try {
            for await (const row of connector.read()) {
                if (row.entity !== current) {
                    await flush();
                    current = row.entity;
                }
                const parsed = ENTITY_SCHEMAS[row.entity].safeParse(row.data);
                if (!parsed.success) {
                    reject(
                        row.entity,
                        row.ref,
                        parsed.error.issues
                            .map((i) => `${i.path.join('.')}: ${i.message}`)
                            .join('; '),
                    );
                    continue;
                }
                pending.push({ ref: row.ref, data: parsed.data as never });
                if (pending.length >= BATCH_SIZE) await flush();
            }
            await flush();
        } catch (err) {
            this.logger.error(`Import ${batchId} failed: ${(err as Error).message}`);
            const ok = sum(perEntity, 'ok');
            await this.repo.finishBatch(batchId, 'failed', ok, sum(perEntity, 'rejected'), [
                ...errors,
                { entity: current ?? 'branch', ref: '-', message: (err as Error).message },
            ]);
            throw err;
        }

        const rowsOk = sum(perEntity, 'ok');
        const rowsRejected = sum(perEntity, 'rejected');
        await this.repo.finishBatch(batchId, 'succeeded', rowsOk, rowsRejected, errors);
        return {
            batchId,
            source: connector.id,
            status: 'succeeded',
            rowsOk,
            rowsRejected,
            perEntity,
            errors,
        };
    }
}

function sum(per: IngestSummary['perEntity'], key: 'ok' | 'rejected'): number {
    return Object.values(per).reduce((n, v) => n + v[key], 0);
}
