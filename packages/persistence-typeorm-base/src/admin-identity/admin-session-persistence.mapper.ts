import type { PersistenceMapper } from '@adapters/persistence-common';
import { AdminSession } from '@core/domain';
import { AdminSessionEntity } from './admin-session.entity.js';

/** Converts an admin web session to and from its row (ADR-007 §2). Stateless. */
export class AdminSessionPersistenceMapper implements PersistenceMapper<
  AdminSession,
  AdminSessionEntity
> {
  toDomain(record: AdminSessionEntity): AdminSession {
    return AdminSession.reconstitute({
      id: record.id,
      tokenHash: record.tokenHash,
      adminUserId: record.adminUserId,
      keepSignedIn: record.keepSignedIn,
      createdAt: record.createdAt,
      lastActivityAt: record.lastActivityAt,
      expiresAt: record.expiresAt,
      passkeyVerifiedAt: record.passkeyVerifiedAt,
    });
  }

  toPersistence(domain: AdminSession): AdminSessionEntity {
    const record = new AdminSessionEntity();
    record.id = domain.id;
    record.tokenHash = domain.tokenHash;
    record.adminUserId = domain.adminUserId;
    record.keepSignedIn = domain.keepSignedIn;
    record.createdAt = domain.createdAt;
    record.lastActivityAt = domain.lastActivityAt;
    record.expiresAt = domain.expiresAt;
    record.passkeyVerifiedAt = domain.passkeyVerifiedAt;
    return record;
  }
}
