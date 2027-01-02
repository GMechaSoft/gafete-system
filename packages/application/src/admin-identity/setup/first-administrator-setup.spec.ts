import 'reflect-metadata';
import { DomainValidationError } from '@core/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  FakePasskeyVerifier,
  FakeServerCodeVerifier,
  InMemoryAdminUserRepository,
  InMemoryInstallationRepository,
  InMemoryPasskeyCeremonyStore,
} from '../../testing/admin-identity-fakes.js';
import {
  FixedClock,
  RecordingAuditPublisher,
  RecordingUnitOfWork,
  SequentialIdGenerator,
} from '../../testing/fakes.js';
import { AdminIdentityAudit } from '../admin-identity-audit.js';
import { CompleteFirstAdministratorSetupCommand } from './complete-first-administrator-setup.command.js';
import { CompleteFirstAdministratorSetupHandler } from './complete-first-administrator-setup.handler.js';
import type { FirstAdministratorInput } from './first-administrator-input.js';
import { GetSetupStatusHandler } from './get-setup-status.handler.js';
import { SetupGate } from './setup-gate.js';
import { StartFirstAdministratorSetupCommand } from './start-first-administrator-setup.command.js';
import { StartFirstAdministratorSetupHandler } from './start-first-administrator-setup.handler.js';

const NOW = new Date('2026-12-28T15:00:00Z');
const input: FirstAdministratorInput = {
  serverCode: 'the-server-code',
  username: 'Ana.Perez',
  email: 'ana@example.com',
  password: 'correct horse battery',
};

function createWizard(serverCode: string | null = 'the-server-code') {
  const unitOfWork = new RecordingUnitOfWork();
  const adminUsers = new InMemoryAdminUserRepository(unitOfWork);
  const installation = new InMemoryInstallationRepository(unitOfWork);
  const challenges = new InMemoryPasskeyCeremonyStore();
  const audit = new RecordingAuditPublisher(unitOfWork);
  const gate = new SetupGate(adminUsers, new FakeServerCodeVerifier(serverCode));
  const commonPasswords = { isCommon: (password: string) => password === 'password1234' };
  const passkeys = new FakePasskeyVerifier();
  const ids = new SequentialIdGenerator(['id-1', 'id-2', 'id-3', 'id-4', 'id-5', 'id-6']);
  const passwordHasher = {
    hash: (password: string) => Promise.resolve(`hashed:${password}`),
    verify: () => Promise.resolve(false),
  };
  const clock = new FixedClock(NOW);
  const start = new StartFirstAdministratorSetupHandler(
    gate,
    commonPasswords,
    passkeys,
    challenges,
    ids,
  );
  const complete = new CompleteFirstAdministratorSetupHandler(
    gate,
    commonPasswords,
    passkeys,
    challenges,
    passwordHasher,
    adminUsers,
    installation,
    unitOfWork,
    new AdminIdentityAudit(audit, ids, clock),
    clock,
  );
  return {
    adminUsers,
    installation,
    challenges,
    audit,
    unitOfWork,
    status: () => new GetSetupStatusHandler(gate).execute(),
    start: (changes: Partial<FirstAdministratorInput> = {}) =>
      start.execute(new StartFirstAdministratorSetupCommand({ ...input, ...changes })),
    complete: (
      registrationId: string,
      signed: unknown,
      changes: Partial<FirstAdministratorInput> = {},
    ) =>
      complete.execute(
        new CompleteFirstAdministratorSetupCommand(
          { ...input, ...changes },
          { registrationId, response: { signed } },
          '10.0.0.7',
        ),
      ),
  };
}

describe('first Administrator setup', () => {
  let wizard: ReturnType<typeof createWizard>;

  beforeEach(() => {
    wizard = createWizard();
  });

  it('creates one enabled Administrator with its passkey and closes the wizard (CA-34)', async () => {
    expect(await wizard.status()).toEqual({ available: true });

    const { registrationId, passkeyOptions } = await wizard.start();
    expect(wizard.adminUsers.stored).toHaveLength(0);
    expect(wizard.challenges.lastTtlSeconds).toBe(300);
    const created = await wizard.complete(registrationId, passkeyOptions.challenge);

    expect(created).toEqual({ userId: 'id-1', username: 'ana.perez' });
    expect(wizard.adminUsers.stored).toHaveLength(1);
    expect(wizard.adminUsers.stored[0]).toMatchObject({
      role: 'ADMINISTRATOR',
      status: 'ENABLED',
      passkeys: [{ credentialId: 'credential-1', registeredAt: NOW }],
    });
    expect(wizard.adminUsers.stored[0]?.credential.passwordHash).toBe(`hashed:${input.password}`);
    expect(await wizard.status()).toEqual({ available: false });
  });

  it('audits the creation with its source and IP, without secrets (ADR-014 §5)', async () => {
    const { registrationId, passkeyOptions } = await wizard.start();
    await wizard.complete(registrationId, passkeyOptions.challenge);

    expect(wizard.audit.published).toEqual([
      {
        eventId: 'id-3',
        type: 'ADMINISTRATOR_CREATED',
        occurredAt: NOW,
        origin: 'server',
        details: { adminUserId: 'id-1', source: 'setup-wizard', ipAddress: '10.0.0.7' },
      },
    ]);
  });

  it('rejects both steps once an Administrator exists (CA-35)', async () => {
    const { registrationId, passkeyOptions } = await wizard.start();
    await wizard.complete(registrationId, passkeyOptions.challenge);

    const rejection = { code: 'SETUP_ALREADY_COMPLETED' };
    await expect(wizard.start()).rejects.toMatchObject(rejection);
    await expect(wizard.complete('any', 'any')).rejects.toMatchObject(rejection);
    expect(wizard.adminUsers.stored).toHaveLength(1);
  });

  it('stores nothing when another wizard finished during this one (ADR-014 §6)', async () => {
    const { registrationId, passkeyOptions } = await wizard.start();
    wizard.installation.completedAt = NOW;

    await expect(wizard.complete(registrationId, passkeyOptions.challenge)).rejects.toMatchObject({
      code: 'SETUP_ALREADY_COMPLETED',
    });
    expect(wizard.unitOfWork.outcomes).toEqual(['rolled back']);
    expect(wizard.adminUsers.stored).toHaveLength(0);
    expect(wizard.audit.published).toHaveLength(0);
  });

  it('rejects a wrong server code in both steps (CA-36)', async () => {
    const { registrationId, passkeyOptions } = await wizard.start();
    const wrong = { serverCode: 'guess' };

    await expect(wizard.start(wrong)).rejects.toMatchObject({ code: 'SERVER_CODE_REJECTED' });
    await expect(
      wizard.complete(registrationId, passkeyOptions.challenge, wrong),
    ).rejects.toMatchObject({ code: 'SERVER_CODE_REJECTED' });
    expect(wizard.adminUsers.stored).toHaveLength(0);
  });

  it('does not exist without a configured server code (CA-36)', async () => {
    const closed = createWizard(null);

    expect(await closed.status()).toEqual({ available: false });
    await expect(closed.start({ serverCode: '' })).rejects.toMatchObject({
      code: 'SETUP_UNAVAILABLE',
    });
  });

  it('validates the data before asking for the passkey', async () => {
    await expect(wizard.start({ email: 'nope', password: 'password1234' })).rejects.toThrow(
      DomainValidationError,
    );
    expect(wizard.challenges.pending.size).toBe(0);
  });

  it('accepts a passkey registration only once', async () => {
    const { registrationId, passkeyOptions } = await wizard.start();

    await expect(wizard.complete(registrationId, 'tampered')).rejects.toMatchObject({
      code: 'PASSKEY_REGISTRATION_REJECTED',
    });
    await expect(wizard.complete(registrationId, passkeyOptions.challenge)).rejects.toMatchObject({
      code: 'PASSKEY_REGISTRATION_EXPIRED',
    });
  });

  it('rejects a passkey asked for another username', async () => {
    const { registrationId, passkeyOptions } = await wizard.start();

    await expect(
      wizard.complete(registrationId, passkeyOptions.challenge, { username: 'someone.else' }),
    ).rejects.toMatchObject({ code: 'PASSKEY_REGISTRATION_EXPIRED' });
  });
});
