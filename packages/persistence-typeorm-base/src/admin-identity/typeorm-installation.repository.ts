import { AdminIdentityErrorCodes, type InstallationRepository } from '@core/domain';
import { translateUniqueViolation } from '../sdk/errors/translate-unique-violation.js';
import type { UniqueViolationReader } from '../sdk/errors/unique-violation-reader.js';
import type { TypeOrmUnitOfWork } from '../sdk/transactions/typeorm-unit-of-work.js';
import {
  INSTALLATION_ID,
  InstallationConstraints,
  InstallationEntity,
} from './installation.entity.js';

const CONFLICT_CODES_BY_CONSTRAINT: ReadonlyMap<string, string> = new Map([
  [InstallationConstraints.PRIMARY_KEY, AdminIdentityErrorCodes.SETUP_ALREADY_COMPLETED],
]);

/**
 * `InstallationRepository` on TypeORM. The primary key serializes concurrent setups: the
 * second insert waits until the first transaction ends (ADR-014 §6).
 */
export class TypeOrmInstallationRepository implements InstallationRepository {
  constructor(
    private readonly unitOfWork: TypeOrmUnitOfWork,
    private readonly readUniqueViolation: UniqueViolationReader,
  ) {}

  async completeSetup(completedAt: Date): Promise<void> {
    await translateUniqueViolation(
      () =>
        this.unitOfWork.entityManager.insert(InstallationEntity, {
          id: INSTALLATION_ID,
          setupCompletedAt: completedAt,
        }),
      this.readUniqueViolation,
      CONFLICT_CODES_BY_CONSTRAINT,
    );
  }
}
