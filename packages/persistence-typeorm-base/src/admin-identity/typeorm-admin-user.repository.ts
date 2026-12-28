import {
  AdminIdentityErrorCodes,
  AdministrativeRoles,
  type AdminUser,
  type AdminUserRepository,
} from '@core/domain';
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

  existsAdministrator(): Promise<boolean> {
    return this.unitOfWork.entityManager.existsBy(AdminUserEntity, {
      role: AdministrativeRoles.ADMINISTRATOR,
    });
  }
}
