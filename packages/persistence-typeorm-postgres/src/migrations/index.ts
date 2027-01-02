import type { MigrationInterface } from 'typeorm';
import { CreateCollaboratorsMigration } from './1796515200000-create-collaborators.js';
import { CreateAdminIdentityMigration } from './1798473600000-create-admin-identity.js';
import { CreateAdminSessionsMigration } from './1798484400000-create-admin-sessions.js';

export type MigrationClass = new () => MigrationInterface;

/**
 * PostgreSQL migrations in execution order. Generated from the entities with TypeORM's schema
 * builder, reviewed and listed here; the schema never changes through `synchronize`
 * (ADR-003). The integration suite fails if they drift from the entities (ADR-022 §3).
 */
export const POSTGRES_MIGRATIONS: readonly MigrationClass[] = [
  CreateCollaboratorsMigration,
  CreateAdminIdentityMigration,
  CreateAdminSessionsMigration,
];
