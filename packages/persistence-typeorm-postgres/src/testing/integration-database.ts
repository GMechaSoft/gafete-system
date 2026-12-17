// Integration test support (ADR-022 §3). Excluded from the build.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DataSource } from 'typeorm';
import { createPostgresDataSource } from '../connection/create-postgres-data-source.js';
import { PostgresConfig } from '../connection/postgres-config.js';

/** The `.env` of docker-compose.yml at the repository root. */
const COMPOSE_ENV_FILE = fileURLToPath(new URL('../../../../.env', import.meta.url));

export interface IntegrationDatabase {
  /** Initialized, with every migration applied. */
  readonly dataSource: DataSource;
  /** Closes the data source and deletes the database. */
  drop(): Promise<void>;
}

/**
 * Creates a throwaway database on the PostgreSQL of docker-compose.yml and runs the
 * migrations on it, so each test file starts from an empty, current schema.
 */
export async function createIntegrationDatabase(): Promise<IntegrationDatabase> {
  const serverUrl = readServerUrl();
  const databaseName = `gafete_test_${randomUUID().replaceAll('-', '')}`;
  await runOnServer(serverUrl, `CREATE DATABASE "${databaseName}"`);

  const config = Object.assign(new PostgresConfig(), {
    DATABASE_URL: `${serverUrl}/${databaseName}`,
    DATABASE_POOL_SIZE: 4,
  });
  const dataSource = createPostgresDataSource(config, 'gafete-integration-tests');
  try {
    await dataSource.initialize();
    await dataSource.runMigrations({ transaction: 'each' });
  } catch (error) {
    if (dataSource.isInitialized) await dataSource.destroy();
    await runOnServer(serverUrl, `DROP DATABASE IF EXISTS "${databaseName}" WITH (FORCE)`);
    throw error;
  }

  return {
    dataSource,
    async drop() {
      if (dataSource.isInitialized) await dataSource.destroy();
      await runOnServer(serverUrl, `DROP DATABASE IF EXISTS "${databaseName}" WITH (FORCE)`);
    },
  };
}

/** `postgres://user:password@localhost:port`, from the compose variables. */
function readServerUrl(): string {
  if (existsSync(COMPOSE_ENV_FILE)) process.loadEnvFile(COMPOSE_ENV_FILE);
  const { POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_PORT = '5433' } = process.env;
  if (!POSTGRES_USER || !POSTGRES_PASSWORD) {
    throw new Error(
      'Integration tests use the PostgreSQL of docker-compose.yml: copy .env.example to .env ' +
        'and run `docker compose up -d --wait postgres`.',
    );
  }
  const credentials = `${encodeURIComponent(POSTGRES_USER)}:${encodeURIComponent(POSTGRES_PASSWORD)}`;
  return `postgres://${credentials}@localhost:${POSTGRES_PORT}`;
}

/** Runs one statement on the compose database, used as the maintenance connection. */
async function runOnServer(serverUrl: string, statement: string): Promise<void> {
  const maintenanceDatabase = process.env.POSTGRES_DB ?? 'postgres';
  const maintenance = new DataSource({
    type: 'postgres',
    url: `${serverUrl}/${maintenanceDatabase}`,
    poolSize: 1,
  });
  await maintenance.initialize();
  try {
    await maintenance.query(statement);
  } finally {
    await maintenance.destroy();
  }
}
