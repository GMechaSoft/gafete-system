import {
  CollaboratorErrorCodes,
  ConflictError,
  type Collaborator,
  type CollaboratorRepository,
} from '@core/domain';
import type { UniqueViolationReader } from '../sdk/errors/unique-violation-reader.js';
import type { TypeOrmUnitOfWork } from '../sdk/transactions/typeorm-unit-of-work.js';
import { CollaboratorPersistenceMapper } from './collaborator-persistence.mapper.js';
import { CollaboratorConstraints, CollaboratorEntity } from './collaborator.entity.js';

/** Which domain conflict each unique constraint stands for (ADR-022 §2). */
const CONFLICT_CODES_BY_CONSTRAINT: ReadonlyMap<string, string> = new Map([
  [CollaboratorConstraints.USERNAME_UNIQUE, CollaboratorErrorCodes.USERNAME_TAKEN],
  [CollaboratorConstraints.CORPORATE_EMAIL_UNIQUE, CollaboratorErrorCodes.CORPORATE_EMAIL_TAKEN],
  [CollaboratorConstraints.EMPLOYEE_NUMBER_UNIQUE, CollaboratorErrorCodes.EMPLOYEE_NUMBER_TAKEN],
]);

/**
 * `CollaboratorRepository` on TypeORM. It works inside the caller's unit of work, and the
 * database's unique constraints decide uniqueness: checking first and inserting after would
 * let two concurrent onboardings both pass the check.
 */
export class TypeOrmCollaboratorRepository implements CollaboratorRepository {
  readonly #mapper = new CollaboratorPersistenceMapper();

  constructor(
    private readonly unitOfWork: TypeOrmUnitOfWork,
    private readonly readUniqueViolation: UniqueViolationReader,
  ) {}

  async add(collaborator: Collaborator): Promise<void> {
    try {
      await this.unitOfWork.entityManager.insert(
        CollaboratorEntity,
        this.#mapper.toPersistence(collaborator),
      );
    } catch (error) {
      const constraint = this.readUniqueViolation(error);
      const conflictCode = constraint && CONFLICT_CODES_BY_CONSTRAINT.get(constraint);
      if (conflictCode) {
        const message = `Constraint ${constraint} rejected the collaborator.`;
        throw new ConflictError(conflictCode, message, { cause: error });
      }
      throw error;
    }
  }

  async findById(id: string): Promise<Collaborator | null> {
    const record = await this.unitOfWork.entityManager.findOneBy(CollaboratorEntity, { id });
    return record ? this.#mapper.toDomain(record) : null;
  }
}
