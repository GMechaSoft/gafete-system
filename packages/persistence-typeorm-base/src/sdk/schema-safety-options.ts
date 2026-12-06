/**
 * Options every TypeORM data source applies last, whatever its engine: the schema changes
 * only through reviewed migrations, never automatically at startup (ADR-003, ADR-009).
 */
export const SCHEMA_SAFETY_OPTIONS = Object.freeze({
  synchronize: false,
  migrationsRun: false,
  dropSchema: false,
} as const);
