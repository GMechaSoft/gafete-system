import type { MigrationInterface } from 'typeorm';

export type MigrationClass = new () => MigrationInterface;

/**
 * PostgreSQL migrations in execution order. Generated with the TypeORM CLI, reviewed and
 * listed here; the schema never changes through `synchronize` (ADR-003).
 */
export const POSTGRES_MIGRATIONS: readonly MigrationClass[] = [];
