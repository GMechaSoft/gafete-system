import { AdminPasskeyEntity } from './admin-identity/admin-passkey.entity.js';
import { AdminSessionEntity } from './admin-identity/admin-session.entity.js';
import { AdminUserEntity } from './admin-identity/admin-user.entity.js';
import { InstallationEntity } from './admin-identity/installation.entity.js';
import { CollaboratorEntity } from './collaborator/collaborator.entity.js';

/** A TypeORM entity class; TypeORM instantiates entities without arguments. */
export type EntityClass = new () => object;

/**
 * Every TypeORM entity of the persistence layer, registered by each engine's data source.
 * Entities live in their feature folder (`src/<feature>/`) and are listed here.
 */
export const TYPEORM_ENTITIES: readonly EntityClass[] = [
  AdminUserEntity,
  AdminPasskeyEntity,
  AdminSessionEntity,
  InstallationEntity,
  CollaboratorEntity,
];
