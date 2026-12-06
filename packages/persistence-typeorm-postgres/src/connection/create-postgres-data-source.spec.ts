import 'reflect-metadata';
import { ConfigurationError, loadConfig } from '@adapters/runtime-common';
import { describe, expect, it } from 'vitest';
import {
  createPostgresDataSource,
  createPostgresDataSourceOptions,
} from './create-postgres-data-source.js';
import { PostgresConfig } from './postgres-config.js';

const DATABASE_URL = 'postgres://gafete:s3cr%40t@localhost:5433/gafete';

describe('PostgresConfig', () => {
  it('accepts a PostgreSQL URL and defaults the pool size', () => {
    const config = loadConfig(PostgresConfig, { DATABASE_URL });

    expect(config.DATABASE_URL).toBe(DATABASE_URL);
    expect(config.DATABASE_POOL_SIZE).toBe(10);
  });

  it.each([
    { DATABASE_URL: 'mysql://gafete@localhost/gafete' },
    { DATABASE_URL: 'not a url' },
    { DATABASE_URL, DATABASE_POOL_SIZE: '0' },
    {},
  ])('rejects %j', (environment) => {
    expect(() => loadConfig(PostgresConfig, environment)).toThrow(ConfigurationError);
  });
});

describe('createPostgresDataSourceOptions', () => {
  const config = loadConfig(PostgresConfig, { DATABASE_URL, DATABASE_POOL_SIZE: '4' });

  it('maps the configuration and never lets TypeORM change the schema', () => {
    expect(createPostgresDataSourceOptions(config, 'gafete-public-api')).toMatchObject({
      type: 'postgres',
      url: DATABASE_URL,
      poolSize: 4,
      applicationName: 'gafete-public-api',
      migrationsTableName: 'schema_migrations',
      synchronize: false,
      migrationsRun: false,
      dropSchema: false,
    });
  });

  it('creates the data source without connecting', () => {
    expect(createPostgresDataSource(config, 'gafete-public-api').isInitialized).toBe(false);
  });
});
