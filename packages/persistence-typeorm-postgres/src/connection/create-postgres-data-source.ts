import { SCHEMA_SAFETY_OPTIONS, TYPEORM_ENTITIES } from '@adapters/persistence-typeorm-base';
import { DataSource, type DataSourceOptions } from 'typeorm';
import { POSTGRES_MIGRATIONS } from '../migrations/index.js';
import type { PostgresConfig } from './postgres-config.js';

export const MIGRATIONS_TABLE_NAME = 'schema_migrations';

/**
 * TypeORM options of the PostgreSQL data source. The schema safety options go last, so
 * nothing here can enable `synchronize`. `applicationName` identifies the process in
 * `pg_stat_activity`.
 */
export function createPostgresDataSourceOptions(
  config: PostgresConfig,
  applicationName: string,
): DataSourceOptions {
  return {
    type: 'postgres',
    url: config.DATABASE_URL,
    poolSize: config.DATABASE_POOL_SIZE,
    applicationName,
    entities: [...TYPEORM_ENTITIES],
    migrations: [...POSTGRES_MIGRATIONS],
    migrationsTableName: MIGRATIONS_TABLE_NAME,
    ...SCHEMA_SAFETY_OPTIONS,
  };
}

/** Creates the data source without connecting; the composition root initializes it. */
export function createPostgresDataSource(
  config: PostgresConfig,
  applicationName: string,
): DataSource {
  return new DataSource(createPostgresDataSourceOptions(config, applicationName));
}
