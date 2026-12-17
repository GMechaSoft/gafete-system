import type { PersistenceMapper } from '@adapters/persistence-common';
import { Collaborator, PasswordCredential } from '@core/domain';
import { CollaboratorEntity } from './collaborator.entity.js';

/** Converts a collaborator to and from its TypeORM row (ADR-007 §2). Stateless. */
export class CollaboratorPersistenceMapper implements PersistenceMapper<
  Collaborator,
  CollaboratorEntity
> {
  toDomain(record: CollaboratorEntity): Collaborator {
    return Collaborator.reconstitute({
      id: record.id,
      username: record.username,
      givenNames: record.givenNames,
      familyNames: record.familyNames,
      corporateEmail: record.corporateEmail,
      employeeNumber: record.employeeNumber,
      jobTitle: record.jobTitle,
      status: record.status,
      credential: PasswordCredential.reconstitute(
        record.passwordHash,
        record.mustChangePassword,
        record.passwordExpiresAt,
      ),
      onboardedAt: record.onboardedAt,
    });
  }

  toPersistence(domain: Collaborator): CollaboratorEntity {
    const record = new CollaboratorEntity();
    record.id = domain.id;
    record.username = domain.username;
    record.givenNames = domain.givenNames;
    record.familyNames = domain.familyNames;
    record.corporateEmail = domain.corporateEmail;
    record.employeeNumber = domain.employeeNumber;
    record.jobTitle = domain.jobTitle;
    record.status = domain.status;
    record.passwordHash = domain.credential.passwordHash;
    record.mustChangePassword = domain.credential.mustChangePassword;
    record.passwordExpiresAt = domain.credential.expiresAt;
    record.onboardedAt = domain.onboardedAt;
    return record;
  }
}
