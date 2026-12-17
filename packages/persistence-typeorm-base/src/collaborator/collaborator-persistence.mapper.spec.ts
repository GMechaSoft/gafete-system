import 'reflect-metadata';
import { Collaborator, CollaboratorStatuses, PasswordCredential } from '@core/domain';
import { describe, expect, it } from 'vitest';
import { CollaboratorPersistenceMapper } from './collaborator-persistence.mapper.js';
import { CollaboratorEntity } from './collaborator.entity.js';

const mapper = new CollaboratorPersistenceMapper();

function snapshotOf(collaborator: Collaborator): Record<string, unknown> {
  return {
    id: collaborator.id,
    username: collaborator.username,
    givenNames: collaborator.givenNames,
    familyNames: collaborator.familyNames,
    corporateEmail: collaborator.corporateEmail,
    employeeNumber: collaborator.employeeNumber,
    jobTitle: collaborator.jobTitle,
    status: collaborator.status,
    passwordHash: collaborator.credential.passwordHash,
    mustChangePassword: collaborator.credential.mustChangePassword,
    expiresAt: collaborator.credential.expiresAt,
    onboardedAt: collaborator.onboardedAt,
  };
}

describe('CollaboratorPersistenceMapper', () => {
  it.each([
    [
      'a generated credential',
      PasswordCredential.reconstitute('$argon2id$h', true, new Date('2026-12-07T05:00:00Z')),
    ],
    ['a chosen credential', PasswordCredential.reconstitute('$argon2id$h', false, null)],
  ])('keeps every field on a round trip, with %s', (_label, credential) => {
    const collaborator = Collaborator.reconstitute({
      id: '019aed2c-6c00-7000-8000-000000000001',
      username: 'ana.perez',
      givenNames: 'Ana María',
      familyNames: 'Pérez Gómez',
      corporateEmail: 'ana.perez@example.com',
      employeeNumber: 'EMP-0042',
      jobTitle: 'Analista de nómina',
      status: CollaboratorStatuses.SUSPENDED,
      credential,
      onboardedAt: new Date('2026-12-06T15:00:00Z'),
    });

    const record = mapper.toPersistence(collaborator);

    expect(record).toBeInstanceOf(CollaboratorEntity);
    expect(snapshotOf(mapper.toDomain(record))).toEqual(snapshotOf(collaborator));
  });
});
