import {
  TypeOrmAdminUserRepository,
  TypeOrmInstallationRepository,
  TypeOrmUnitOfWork,
} from '@adapters/persistence-typeorm-base';
import { AdminUser, PasswordCredential, type Clock } from '@core/domain';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { readPostgresUniqueViolation } from '../errors/read-postgres-unique-violation.js';
import {
  createIntegrationDatabase,
  type IntegrationDatabase,
} from '../testing/integration-database.js';

const NOW = new Date('2026-12-28T15:00:00Z');
const clock: Clock = { now: () => NOW, timeZone: 'America/Bogota' };

function administrator(sequence: number, changes: { username?: string; email?: string } = {}) {
  return AdminUser.createFirstAdministrator(
    `019aed2c-6c00-7000-8000-00000000000${String(sequence)}`,
    {
      username: changes.username ?? `admin${String(sequence)}`,
      email: changes.email ?? `admin${String(sequence)}@example.com`,
    },
    PasswordCredential.chosen('$argon2id$h'),
    {
      credentialId: `credential-${String(sequence)}`,
      publicKey: 'a2V5',
      signatureCounter: 4_294_967_295,
      transports: ['internal', 'hybrid'],
      registeredAt: NOW,
    },
    clock,
  );
}

describe('administrative identity on PostgreSQL', () => {
  let database: IntegrationDatabase;
  let unitOfWork: TypeOrmUnitOfWork;
  let adminUsers: TypeOrmAdminUserRepository;
  let installation: TypeOrmInstallationRepository;

  const countOf = async (table: string): Promise<number> => {
    const rows = await database.dataSource.query<{ total: number }[]>(
      `SELECT count(*)::int AS "total" FROM "${table}"`,
    );
    return rows[0]?.total ?? -1;
  };

  beforeAll(async () => {
    database = await createIntegrationDatabase();
    unitOfWork = new TypeOrmUnitOfWork(database.dataSource);
    adminUsers = new TypeOrmAdminUserRepository(unitOfWork, readPostgresUniqueViolation);
    installation = new TypeOrmInstallationRepository(unitOfWork, readPostgresUniqueViolation);
  });

  beforeEach(async () => {
    await database.dataSource.query(`TRUNCATE "admin_users", "installation" CASCADE`);
  });

  afterAll(async () => {
    await database.drop();
  });

  it('stores an account with its passkey', async () => {
    expect(await adminUsers.existsAdministrator()).toBe(false);

    await adminUsers.add(administrator(1));

    expect(await adminUsers.existsAdministrator()).toBe(true);
    expect(await database.dataSource.query(`SELECT * FROM "admin_passkeys"`)).toEqual([
      {
        credential_id: 'credential-1',
        admin_user_id: administrator(1).id,
        public_key: 'a2V5',
        signature_counter: '4294967295',
        transports: 'internal,hybrid',
        registered_at: NOW,
      },
    ]);
  });

  it.each([
    ['ADMIN_USER_USERNAME_TAKEN', { username: 'ADMIN1' }],
    ['ADMIN_USER_EMAIL_TAKEN', { email: 'Admin1@example.com' }],
  ])('reports %s ignoring case', async (code, changes) => {
    await adminUsers.add(administrator(1));

    await expect(adminUsers.add(administrator(2, changes))).rejects.toMatchObject({ code });
  });

  it('stores neither the account nor the passkey when the passkey is taken', async () => {
    await adminUsers.add(administrator(1));
    const other = administrator(2);
    const stolen = AdminUser.reconstitute({
      id: other.id,
      username: other.username,
      email: other.email,
      role: other.role,
      status: other.status,
      credential: other.credential,
      passkeys: administrator(1).passkeys,
      createdAt: NOW,
    });

    await expect(adminUsers.add(stolen)).rejects.toMatchObject({
      code: 'ADMIN_USER_PASSKEY_TAKEN',
    });
    expect(await countOf('admin_users')).toBe(1);
  });

  it('lets only one of several concurrent setups create an Administrator (CA-34)', async () => {
    const setups = [1, 2, 3, 4].map((sequence) =>
      unitOfWork.run(async () => {
        await installation.completeSetup(NOW);
        await adminUsers.add(administrator(sequence));
      }),
    );

    const outcomes = await Promise.allSettled(setups);

    const rejected = outcomes.filter((outcome) => outcome.status === 'rejected');
    expect(rejected).toHaveLength(3);
    for (const { reason } of rejected) {
      expect(reason).toMatchObject({ code: 'SETUP_ALREADY_COMPLETED' });
    }
    expect(await countOf('admin_users')).toBe(1);
  });

  it('keeps the wizard open when the setup rolls back', async () => {
    const failed = unitOfWork.run(async () => {
      await installation.completeSetup(NOW);
      throw new Error('boom');
    });

    await expect(failed).rejects.toThrow('boom');
    expect(await countOf('installation')).toBe(0);
  });
});
