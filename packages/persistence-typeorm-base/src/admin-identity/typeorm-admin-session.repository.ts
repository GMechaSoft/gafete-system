import type { AdminSession, AdminSessionRepository, InactiveSessionBounds } from '@core/domain';
import { LessThanOrEqual } from 'typeorm';
import type { TypeOrmUnitOfWork } from '../sdk/transactions/typeorm-unit-of-work.js';
import { AdminSessionPersistenceMapper } from './admin-session-persistence.mapper.js';
import { AdminSessionEntity } from './admin-session.entity.js';

/** `AdminSessionRepository` on TypeORM, inside the caller's unit of work (ADR-022). */
export class TypeOrmAdminSessionRepository implements AdminSessionRepository {
  readonly #mapper = new AdminSessionPersistenceMapper();

  constructor(private readonly unitOfWork: TypeOrmUnitOfWork) {}

  async add(session: AdminSession): Promise<void> {
    await this.unitOfWork.entityManager.insert(
      AdminSessionEntity,
      this.#mapper.toPersistence(session),
    );
  }

  async findByTokenHash(tokenHash: string): Promise<AdminSession | null> {
    const record = await this.unitOfWork.entityManager.findOneBy(AdminSessionEntity, { tokenHash });
    return record && this.#mapper.toDomain(record);
  }

  async saveActivity(sessionId: string, lastActivityAt: Date): Promise<void> {
    await this.unitOfWork.entityManager.update(
      AdminSessionEntity,
      { id: sessionId },
      { lastActivityAt },
    );
  }

  async savePasskeyVerification(sessionId: string, verifiedAt: Date): Promise<void> {
    await this.unitOfWork.entityManager.update(
      AdminSessionEntity,
      { id: sessionId },
      { passkeyVerifiedAt: verifiedAt },
    );
  }

  async remove(sessionId: string): Promise<void> {
    await this.unitOfWork.entityManager.delete(AdminSessionEntity, { id: sessionId });
  }

  async removeAllOf(adminUserId: string): Promise<number> {
    const result = await this.unitOfWork.entityManager.delete(AdminSessionEntity, { adminUserId });
    return result.affected ?? 0;
  }

  async removeInactive({ expiredBy, idleSince }: InactiveSessionBounds): Promise<void> {
    const { entityManager } = this.unitOfWork;
    await entityManager.delete(AdminSessionEntity, { expiresAt: LessThanOrEqual(expiredBy) });
    await entityManager.delete(AdminSessionEntity, {
      keepSignedIn: false,
      lastActivityAt: LessThanOrEqual(idleSince),
    });
  }
}
