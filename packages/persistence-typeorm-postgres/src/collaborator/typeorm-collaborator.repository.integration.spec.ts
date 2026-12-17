// The base package's repository and unit of work on PostgreSQL (ADR-022 §3).
import {
  TypeOrmCollaboratorRepository,
  TypeOrmUnitOfWork,
} from '@adapters/persistence-typeorm-base';
import {
  Collaborator,
  ConflictError,
  PasswordCredential,
  type Clock,
  type CollaboratorProfile,
} from '@core/domain';
import { randomUUIDv7 as createUuidV7 } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { readPostgresUniqueViolation } from '../errors/read-postgres-unique-violation.js';
import {
  createIntegrationDatabase,
  type IntegrationDatabase,
} from '../testing/integration-database.js';

const clock: Clock = {
  now: () => new Date('2026-12-06T15:00:00.123Z'),
  timeZone: 'America/Bogota',
};

const profile: CollaboratorProfile = {
  username: 'ana.perez',
  givenNames: 'Ana María',
  familyNames: 'Pérez Gómez',
  corporateEmail: 'ana.perez@example.com',
  employeeNumber: 'EMP-0042',
  jobTitle: 'Analista de nómina',
};

function newCollaborator(overrides: Partial<CollaboratorProfile> = {}): Collaborator {
  return Collaborator.create(
    createUuidV7(),
    { ...profile, ...overrides },
    PasswordCredential.generated('$argon2id$v=19$m=19456,t=2,p=1$c2FsdA$aGFzaA', clock),
    clock,
  );
}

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
    passwordExpiresAt: collaborator.credential.expiresAt,
    onboardedAt: collaborator.onboardedAt,
  };
}

describe('TypeOrmCollaboratorRepository on PostgreSQL', () => {
  let database: IntegrationDatabase;
  let unitOfWork: TypeOrmUnitOfWork;
  let repository: TypeOrmCollaboratorRepository;

  beforeAll(async () => {
    database = await createIntegrationDatabase();
    unitOfWork = new TypeOrmUnitOfWork(database.dataSource);
    repository = new TypeOrmCollaboratorRepository(unitOfWork, readPostgresUniqueViolation);
  });

  afterAll(async () => {
    await database.drop();
  });

  beforeEach(async () => {
    await database.dataSource.query('TRUNCATE "collaborators"');
  });

  it('stores a collaborator and reads every field back, to the millisecond', async () => {
    const collaborator = newCollaborator();

    await unitOfWork.run(() => repository.add(collaborator));
    const stored = await repository.findById(collaborator.id);

    expect(stored && snapshotOf(stored)).toEqual({
      id: collaborator.id,
      username: 'ana.perez',
      givenNames: 'Ana María',
      familyNames: 'Pérez Gómez',
      corporateEmail: 'ana.perez@example.com',
      employeeNumber: 'EMP-0042',
      jobTitle: 'Analista de nómina',
      status: 'ACTIVE',
      passwordHash: collaborator.credential.passwordHash,
      mustChangePassword: true,
      passwordExpiresAt: new Date('2026-12-07T05:00:00.000Z'),
      onboardedAt: new Date('2026-12-06T15:00:00.123Z'),
    });
  });

  it('finds nothing for an unknown id', async () => {
    await expect(repository.findById(createUuidV7())).resolves.toBeNull();
  });

  it.each([
    ['username', { username: 'ANA.PEREZ' }, 'COLLABORATOR_USERNAME_TAKEN'],
    [
      'corporate e-mail',
      { corporateEmail: 'Ana.Perez@Example.com' },
      'COLLABORATOR_CORPORATE_EMAIL_TAKEN',
    ],
    ['employee number', { employeeNumber: 'emp-0042' }, 'COLLABORATOR_EMPLOYEE_NUMBER_TAKEN'],
  ] as const)(
    'rejects a taken %s, whatever its case, as a conflict (CA-63)',
    async (_field, taken, code) => {
      await unitOfWork.run(() => repository.add(newCollaborator()));
      const unique = {
        username: 'other.user',
        corporateEmail: 'other@example.com',
        employeeNumber: 'EMP-9999',
      };

      const attempt = unitOfWork.run(() =>
        repository.add(newCollaborator({ ...unique, ...taken })),
      );

      await expect(attempt).rejects.toBeInstanceOf(ConflictError);
      await expect(attempt).rejects.toMatchObject({ code });
    },
  );

  it('lets only one of two concurrent onboardings with the same username win', async () => {
    const results = await Promise.allSettled([
      unitOfWork.run(() =>
        repository.add(
          newCollaborator({ corporateEmail: 'first@example.com', employeeNumber: 'EMP-1' }),
        ),
      ),
      unitOfWork.run(() =>
        repository.add(
          newCollaborator({ corporateEmail: 'second@example.com', employeeNumber: 'EMP-2' }),
        ),
      ),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
    const rejected = results.find((result) => result.status === 'rejected');
    expect(rejected?.reason).toMatchObject({ code: 'COLLABORATOR_USERNAME_TAKEN' });
  });

  describe('TypeOrmUnitOfWork', () => {
    it('rolls back every write when the work fails', async () => {
      const collaborator = newCollaborator();

      await expect(
        unitOfWork.run(async () => {
          await repository.add(collaborator);
          throw new Error('a later step failed');
        }),
      ).rejects.toThrow('a later step failed');

      await expect(repository.findById(collaborator.id)).resolves.toBeNull();
    });

    it('joins the outer transaction from a nested run', async () => {
      const outer = newCollaborator();
      const inner = newCollaborator({
        username: 'inner.user',
        corporateEmail: 'inner@example.com',
        employeeNumber: 'EMP-2',
      });

      await expect(
        unitOfWork.run(async () => {
          await repository.add(outer);
          await unitOfWork.run(() => repository.add(inner));
          throw new Error('roll back both');
        }),
      ).rejects.toThrow('roll back both');

      await expect(repository.findById(outer.id)).resolves.toBeNull();
      await expect(repository.findById(inner.id)).resolves.toBeNull();
    });

    it('sees its own uncommitted writes inside the transaction', async () => {
      const collaborator = newCollaborator();

      const foundInside = await unitOfWork.run(async () => {
        await repository.add(collaborator);
        return repository.findById(collaborator.id);
      });

      expect(foundInside?.id).toBe(collaborator.id);
    });
  });
});
