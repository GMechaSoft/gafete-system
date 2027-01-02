import {
  TypeOrmAdminSessionRepository,
  TypeOrmAdminUserRepository,
  TypeOrmInstallationRepository,
  TypeOrmUnitOfWork,
} from '@adapters/persistence-typeorm-base';
import { AdminSession, AdminUser, PasswordCredential, type Clock } from '@core/domain';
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
  let sessions: TypeOrmAdminSessionRepository;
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
    sessions = new TypeOrmAdminSessionRepository(unitOfWork);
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

  it('finds an account by username, ignoring case, and by id', async () => {
    const stored = administrator(1);
    await adminUsers.add(stored);

    for (const found of [
      await adminUsers.findByUsername('ADMIN1'),
      await adminUsers.findById(stored.id),
    ]) {
      expect(found).toMatchObject({ id: stored.id, passkeys: stored.passkeys });
    }
    expect(await adminUsers.findByUsername('nobody')).toBeNull();
  });

  it('updates the password, the counter and the passkeys of an account (CA-37)', async () => {
    await adminUsers.add(administrator(1));
    const account = administrator(1);
    const [first] = account.passkeys;
    if (!first) throw new Error('The account has no passkey.');
    account.replaceCredential(PasswordCredential.chosen('$argon2id$new'));
    account.recordPasskeyUse('credential-1', 9);
    account.addPasskey({ ...first, credentialId: 'credential-1b' });

    await adminUsers.update(account);

    const updated = await adminUsers.findById(account.id);
    expect(updated?.credential.passwordHash).toBe('$argon2id$new');
    const counters = updated?.passkeys.map((passkey) => [
      passkey.credentialId,
      passkey.signatureCounter,
    ]);
    expect(new Map(counters as [string, number][])).toEqual(
      new Map([
        ['credential-1', 9],
        ['credential-1b', 4_294_967_295],
      ]),
    );
  });

  it("never takes over another account's passkey", async () => {
    await adminUsers.add(administrator(1));
    await adminUsers.add(administrator(2));
    const thief = administrator(2);
    const [victimPasskey] = administrator(1).passkeys;
    if (!victimPasskey) throw new Error('The account has no passkey.');
    thief.addPasskey(victimPasskey);

    await expect(adminUsers.update(thief)).rejects.toMatchObject({
      code: 'ADMIN_USER_PASSKEY_TAKEN',
    });
    expect((await adminUsers.findById(administrator(1).id))?.passkeys).toHaveLength(1);
  });

  it('makes a second change of the same account wait for the first', async () => {
    await adminUsers.add(administrator(1));
    const { id } = administrator(1);
    const signInOnce = () =>
      unitOfWork.run(async () => {
        const account = await adminUsers.findByIdForUpdate(id);
        if (!account) throw new Error('The account was not found.');
        const counter = account.passkeys[0]?.signatureCounter ?? 0;
        account.recordPasskeyUse('credential-1', counter - 1);
        await adminUsers.update(account);
      });

    await Promise.all([signInOnce(), signInOnce(), signInOnce()]);

    const account = await adminUsers.findById(id);
    expect(account?.passkeys[0]?.signatureCounter).toBe(4_294_967_295 - 3);
  });

  describe('sessions', () => {
    const MINUTE = 60_000;
    const policy = {
      idleTimeoutMs: 30 * MINUTE,
      absoluteLifetimeMs: 60 * MINUTE,
      reauthenticationWindowMs: 5 * MINUTE,
    };
    const session = (sequence: number, keepSignedIn = false, account = 1) =>
      AdminSession.open(
        {
          id: `019aed2c-6c00-7000-8000-0000000001${String(sequence).padStart(2, '0')}`,
          tokenHash: `hash-${String(sequence)}`,
          adminUserId: administrator(account).id,
          keepSignedIn,
        },
        policy,
        clock,
      );
    const after = (elapsedMs: number) => new Date(NOW.getTime() + elapsedMs);

    beforeEach(async () => {
      await adminUsers.add(administrator(1));
      await adminUsers.add(administrator(2));
    });

    it('stores, finds and updates a session', async () => {
      await sessions.add(session(1, true));
      await sessions.saveActivity(session(1).id, after(MINUTE));
      await sessions.savePasskeyVerification(session(1).id, after(2 * MINUTE));

      expect(await sessions.findByTokenHash('hash-1')).toMatchObject({
        id: session(1).id,
        adminUserId: administrator(1).id,
        keepSignedIn: true,
        createdAt: NOW,
        lastActivityAt: after(MINUTE),
        expiresAt: after(60 * MINUTE),
        passkeyVerifiedAt: after(2 * MINUTE),
      });
      expect(await sessions.findByTokenHash('hash-2')).toBeNull();
    });

    it("revokes one session or all of an account's, and no others (CA-56)", async () => {
      for (const [sequence, account] of [
        [1, 1],
        [2, 1],
        [3, 1],
        [4, 2],
      ] as const) {
        await sessions.add(session(sequence, false, account));
      }

      await sessions.remove(session(1).id);
      expect(await sessions.findByTokenHash('hash-1')).toBeNull();
      expect(await sessions.removeAllOf(administrator(1).id)).toBe(2);
      expect(await countOf('admin_sessions')).toBe(1);
      expect(await sessions.findByTokenHash('hash-4')).not.toBeNull();
    });

    it('cleans up only idle and expired sessions', async () => {
      await sessions.add(session(1));
      await sessions.add(session(2, true));

      await sessions.removeInactive({ expiredBy: after(30 * MINUTE), idleSince: NOW });
      expect(await sessions.findByTokenHash('hash-1')).toBeNull();
      expect(await sessions.findByTokenHash('hash-2')).not.toBeNull();

      await sessions.removeInactive({ expiredBy: after(60 * MINUTE), idleSince: NOW });
      expect(await countOf('admin_sessions')).toBe(0);
    });
  });
});
