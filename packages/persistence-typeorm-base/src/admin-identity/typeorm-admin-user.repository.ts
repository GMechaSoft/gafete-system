import {
  AdminIdentityErrorCodes,
  AdministrativeRoles,
  AdminUser,
  type AdminUserRepository,
} from '@core/domain';
import { In, type FindOneOptions } from 'typeorm';
import { translateUniqueViolation } from '../sdk/errors/translate-unique-violation.js';
import type { UniqueViolationReader } from '../sdk/errors/unique-violation-reader.js';
import type { TypeOrmUnitOfWork } from '../sdk/transactions/typeorm-unit-of-work.js';
import { AdminPasskeyConstraints, AdminPasskeyEntity } from './admin-passkey.entity.js';
import { AdminUserPersistenceMapper } from './admin-user-persistence.mapper.js';
import { AdminUserConstraints, AdminUserEntity } from './admin-user.entity.js';

const CONFLICT_CODES_BY_CONSTRAINT: ReadonlyMap<string, string> = new Map([
  [AdminUserConstraints.USERNAME_UNIQUE, AdminIdentityErrorCodes.USERNAME_TAKEN],
  [AdminUserConstraints.EMAIL_UNIQUE, AdminIdentityErrorCodes.EMAIL_TAKEN],
  [AdminPasskeyConstraints.PRIMARY_KEY, AdminIdentityErrorCodes.PASSKEY_TAKEN],
]);

/** `AdminUserRepository` on TypeORM, inside the caller's unit of work (ADR-022). */
export class TypeOrmAdminUserRepository implements AdminUserRepository {
  readonly #mapper = new AdminUserPersistenceMapper();

  constructor(
    private readonly unitOfWork: TypeOrmUnitOfWork,
    private readonly readUniqueViolation: UniqueViolationReader,
  ) {}

  async add(adminUser: AdminUser): Promise<void> {
    const { adminUser: record, passkeys } = this.#mapper.toPersistence(adminUser);
    // Two inserts: `run` joins the caller's transaction, or opens one so neither stays alone.
    await translateUniqueViolation(
      () =>
        this.unitOfWork.run(async () => {
          const { entityManager } = this.unitOfWork;
          await entityManager.insert(AdminUserEntity, record);
          if (passkeys.length > 0) {
            await entityManager.insert(AdminPasskeyEntity, [...passkeys]);
          }
        }),
      this.readUniqueViolation,
      CONFLICT_CODES_BY_CONSTRAINT,
    );
  }

  findByUsername(username: string): Promise<AdminUser | null> {
    return this.load({ where: { username: AdminUser.normalizeUsername(username) } });
  }

  findById(id: string): Promise<AdminUser | null> {
    return this.load({ where: { id } });
  }

  findByIdForUpdate(id: string): Promise<AdminUser | null> {
    return this.load({ where: { id }, lock: { mode: 'pessimistic_write' } });
  }

  async update(adminUser: AdminUser): Promise<void> {
    const { adminUser: record, passkeys } = this.#mapper.toPersistence(adminUser);
    await translateUniqueViolation(
      () =>
        this.unitOfWork.run(async () => {
          const { entityManager } = this.unitOfWork;
          const { id: adminUserId } = record;
          await entityManager.update(AdminUserEntity, { id: adminUserId }, record);

          const stored = await entityManager.findBy(AdminPasskeyEntity, { adminUserId });
          const storedIds = new Set(stored.map(({ credentialId }) => credentialId));
          const keptIds = new Set(passkeys.map(({ credentialId }) => credentialId));
          const removedIds = [...storedIds].filter((credentialId) => !keptIds.has(credentialId));
          if (removedIds.length > 0) {
            await entityManager.delete(AdminPasskeyEntity, {
              adminUserId,
              credentialId: In(removedIds),
            });
          }
          for (const passkey of passkeys) {
            const { credentialId, signatureCounter } = passkey;
            if (storedIds.has(credentialId)) {
              // Of a registered passkey only the counter changes.
              await entityManager.update(
                AdminPasskeyEntity,
                { adminUserId, credentialId },
                { signatureCounter },
              );
            } else {
              // An insert, never an upsert: it must not take over another account's passkey.
              await entityManager.insert(AdminPasskeyEntity, passkey);
            }
          }
        }),
      this.readUniqueViolation,
      CONFLICT_CODES_BY_CONSTRAINT,
    );
  }

  existsAdministrator(): Promise<boolean> {
    return this.unitOfWork.entityManager.existsBy(AdminUserEntity, {
      role: AdministrativeRoles.ADMINISTRATOR,
    });
  }

  private async load(options: FindOneOptions<AdminUserEntity>): Promise<AdminUser | null> {
    const { entityManager } = this.unitOfWork;
    const adminUser = await entityManager.findOne(AdminUserEntity, options);
    if (!adminUser) return null;
    const passkeys = await entityManager.find(AdminPasskeyEntity, {
      where: { adminUserId: adminUser.id },
      order: { registeredAt: 'ASC' },
    });
    return this.#mapper.toDomain({ adminUser, passkeys });
  }
}
