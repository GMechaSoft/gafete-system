import 'reflect-metadata';
import { loadConfig } from '@adapters/runtime-common';
import { createPostgresDataSource } from '../connection/create-postgres-data-source.js';
import { PostgresConfig } from '../connection/postgres-config.js';

// Applies the pending migrations to DATABASE_URL: `pnpm db:migrate`. A deliberate step of each
// deployment; no process migrates at startup (ADR-019 §4).
const dataSource = createPostgresDataSource(
  loadConfig(PostgresConfig, process.env),
  'gafete-migrations',
);
await dataSource.initialize();
try {
  const applied = await dataSource.runMigrations({ transaction: 'each' });
  const names = applied.map((migration) => `- ${migration.name}`);
  console.log(names.length > 0 ? `Applied:\n${names.join('\n')}` : 'No pending migrations.');
} finally {
  await dataSource.destroy();
}
