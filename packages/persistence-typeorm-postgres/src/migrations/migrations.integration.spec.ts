import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createIntegrationDatabase,
  type IntegrationDatabase,
} from '../testing/integration-database.js';
import { POSTGRES_MIGRATIONS } from './index.js';

describe('PostgreSQL migrations', () => {
  let database: IntegrationDatabase;

  beforeAll(async () => {
    database = await createIntegrationDatabase();
  });

  afterAll(async () => {
    await database.drop();
  });

  it('leave the schema exactly as the entities describe it (ADR-022 §3)', async () => {
    const pending = await database.dataSource.driver.createSchemaBuilder().log();

    expect(pending.upQueries.map((query) => query.query)).toEqual([]);
  });

  it('revert every migration and apply them again', async () => {
    const { dataSource } = database;

    for (const _migration of POSTGRES_MIGRATIONS) await dataSource.undoLastMigration();
    expect(await dataSource.query(`SELECT to_regclass('collaborators') AS "table"`)).toEqual([
      { table: null },
    ]);

    const applied = await dataSource.runMigrations({ transaction: 'each' });
    expect(applied).toHaveLength(POSTGRES_MIGRATIONS.length);
  });
});
