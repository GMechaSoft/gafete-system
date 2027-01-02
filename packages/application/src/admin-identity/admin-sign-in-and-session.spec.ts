import 'reflect-metadata';
import {
  AdminUser,
  PasswordCredential,
  type AdminSessionPolicy,
  type AdminUserState,
  type Passkey,
} from '@core/domain';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FakePasskeyVerifier,
  InMemoryAdminSessionRepository,
  InMemoryAdminUserRepository,
  InMemoryPasskeyCeremonyStore,
  RecordingSignInAttemptLimiter,
  SequentialSecretTokens,
} from '../testing/admin-identity-fakes.js';
import {
  FixedClock,
  RecordingAuditPublisher,
  RecordingUnitOfWork,
  SequentialIdGenerator,
} from '../testing/fakes.js';
import { AdminIdentityAudit } from './admin-identity-audit.js';
import { AuthenticateAdminSessionCommand } from './session/authenticate-admin-session.command.js';
import { AuthenticateAdminSessionHandler } from './session/authenticate-admin-session.handler.js';
import type { AuthenticatedAdminSession } from './session/authenticated-admin-session.js';
import { CompletePasskeyAdditionHandler } from './session/complete-passkey-addition.handler.js';
import { CompleteReauthenticationHandler } from './session/complete-reauthentication.handler.js';
import {
  CompletePasskeyAdditionCommand,
  StartPasskeyAdditionCommand,
} from './session/passkey-addition.commands.js';
import {
  CompleteReauthenticationCommand,
  StartReauthenticationCommand,
} from './session/reauthentication.commands.js';
import { RecentPasskeyGate } from './session/recent-passkey-gate.js';
import { SignOutAdminCommand } from './session/sign-out-admin.command.js';
import { SignOutAdminHandler } from './session/sign-out-admin.handler.js';
import { StartPasskeyAdditionHandler } from './session/start-passkey-addition.handler.js';
import { StartReauthenticationHandler } from './session/start-reauthentication.handler.js';
import { CompleteAdminSignInCommand } from './sign-in/complete-admin-sign-in.command.js';
import { CompleteAdminSignInHandler } from './sign-in/complete-admin-sign-in.handler.js';
import { StartAdminSignInCommand } from './sign-in/start-admin-sign-in.command.js';
import { StartAdminSignInHandler } from './sign-in/start-admin-sign-in.handler.js';

const NOW = new Date('2026-12-28T15:00:00Z');
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const IP_ADDRESS = '10.0.0.7';
const PASSWORD = 'correct horse battery';
const policy: AdminSessionPolicy = {
  idleTimeoutMs: 30 * MINUTE,
  absoluteLifetimeMs: 30 * DAY,
  reauthenticationWindowMs: 5 * MINUTE,
};
const passkey = (credentialId: string): Passkey => ({
  credentialId,
  publicKey: 'public-key',
  signatureCounter: 0,
  transports: ['internal'],
  registeredAt: NOW,
});

function createPortal() {
  const clock = new FixedClock(NOW);
  const unitOfWork = new RecordingUnitOfWork();
  const adminUsers = new InMemoryAdminUserRepository(unitOfWork);
  const sessions = new InMemoryAdminSessionRepository();
  const ceremonies = new InMemoryPasskeyCeremonyStore();
  const limiter = new RecordingSignInAttemptLimiter();
  const tokens = new SequentialSecretTokens();
  const ids = new SequentialIdGenerator(Array.from({ length: 50 }, (_, index) => `id-${index}`));
  const publisher = new RecordingAuditPublisher(unitOfWork);
  const audit = new AdminIdentityAudit(publisher, ids, clock);
  const passkeys = new FakePasskeyVerifier();
  const gate = new RecentPasskeyGate(policy, clock);
  const passwordHasher = {
    hash: (password: string) => Promise.resolve(`hashed:${password}`),
    verify: vi.fn((password: string, hash: string) =>
      Promise.resolve(hash === `hashed:${password}`),
    ),
  };
  const commonPasswords = { isCommon: (password: string) => password === 'password1234' };

  const start = new StartAdminSignInHandler(
    limiter,
    adminUsers,
    passwordHasher,
    passkeys,
    ceremonies,
    tokens,
    audit,
    clock,
  );
  const complete = new CompleteAdminSignInHandler(
    ceremonies,
    passkeys,
    commonPasswords,
    passwordHasher,
    adminUsers,
    sessions,
    policy,
    unitOfWork,
    tokens,
    ids,
    audit,
    clock,
  );
  const authenticate = new AuthenticateAdminSessionHandler(
    sessions,
    adminUsers,
    policy,
    tokens,
    clock,
  );
  const signOut = new SignOutAdminHandler(sessions, audit);
  const startReauthentication = new StartReauthenticationHandler(
    adminUsers,
    passkeys,
    ceremonies,
    ids,
  );
  const completeReauthentication = new CompleteReauthenticationHandler(
    ceremonies,
    passkeys,
    adminUsers,
    sessions,
    unitOfWork,
    audit,
    clock,
  );
  const startAddition = new StartPasskeyAdditionHandler(
    gate,
    adminUsers,
    passkeys,
    ceremonies,
    ids,
  );
  const completeAddition = new CompletePasskeyAdditionHandler(
    ceremonies,
    passkeys,
    adminUsers,
    unitOfWork,
    audit,
    clock,
  );

  const portal = {
    clock,
    adminUsers,
    sessions,
    ceremonies,
    limiter,
    publisher,
    passwordHasher,
    auditedTypes: () => publisher.published.map(({ type }) => type),
    /** Creates or replaces the account `ana`. */
    account(changes: Partial<AdminUserState> = {}): void {
      const account = AdminUser.reconstitute({
        id: 'user-1',
        username: 'ana',
        email: 'ana@example.com',
        role: 'HR_MANAGER',
        status: 'ENABLED',
        credential: PasswordCredential.chosen(`hashed:${PASSWORD}`),
        passkeys: [passkey('key-1')],
        createdAt: NOW,
        ...changes,
      });
      if (adminUsers.stored.length === 0) adminUsers.stored.push(account);
      else adminUsers.replace(account);
    },
    start: (username = 'ana', password = PASSWORD, keepSignedIn = false) =>
      start.execute(new StartAdminSignInCommand({ username, password, keepSignedIn }, IP_ADDRESS)),
    complete: (signInToken: string, response: Record<string, unknown>, newPassword?: string) =>
      complete.execute(
        new CompleteAdminSignInCommand(
          { signInToken, passkeyResponse: response, newPassword },
          IP_ADDRESS,
        ),
      ),
    async signIn({ keepSignedIn = false, credentialId = 'key-1' } = {}): Promise<string> {
      const { signInToken, passkeyOptions } = await portal.start('ana', PASSWORD, keepSignedIn);
      const response = { id: credentialId, signed: passkeyOptions.challenge };
      return (await portal.complete(signInToken, response)).sessionToken;
    },
    authenticate: (sessionToken: string) =>
      authenticate.execute(new AuthenticateAdminSessionCommand(sessionToken)),
    signOut: (session: AuthenticatedAdminSession, scope: 'CURRENT' | 'ALL') =>
      signOut.execute(new SignOutAdminCommand(session, scope, IP_ADDRESS)),
    startReauthentication: (session: AuthenticatedAdminSession) =>
      startReauthentication.execute(new StartReauthenticationCommand(session)),
    completeReauthentication: (
      session: AuthenticatedAdminSession,
      ceremonyId: string,
      passkeyResponse: Record<string, unknown>,
    ) =>
      completeReauthentication.execute(
        new CompleteReauthenticationCommand(session, { ceremonyId, passkeyResponse }, IP_ADDRESS),
      ),
    startAddition: (session: AuthenticatedAdminSession) =>
      startAddition.execute(new StartPasskeyAdditionCommand(session)),
    completeAddition: (
      session: AuthenticatedAdminSession,
      ceremonyId: string,
      passkeyResponse: Record<string, unknown>,
    ) =>
      completeAddition.execute(
        new CompletePasskeyAdditionCommand(session, { ceremonyId, passkeyResponse }, IP_ADDRESS),
      ),
  };
  return portal;
}

describe('admin web sign-in and session', () => {
  let portal: ReturnType<typeof createPortal>;

  beforeEach(() => {
    portal = createPortal();
    portal.account();
  });

  describe('password (CA-04, ADR-023 §2)', () => {
    it('asks for the passkey after the right password and opens no session yet (CA-32)', async () => {
      expect(await portal.start(' ANA ')).toMatchObject({
        passkeyAction: 'VERIFY',
        passkeyOptions: { allowedIds: ['key-1'] },
        mustChangePassword: false,
      });
      expect(portal.sessions.stored.size).toBe(0);
      expect(portal.limiter.succeeded).toEqual([
        { realm: 'ADMIN_WEB', username: 'ana', ipAddress: IP_ADDRESS },
      ]);
    });

    it.each([
      ['an unknown account', {}, 'nobody', PASSWORD],
      ['blank fields', {}, '  ', ''],
      ['an impossible username', {}, 'ana\u0000', PASSWORD],
      ['a wrong password', {}, 'ana', 'wrong'],
      ['a disabled account', { status: 'DISABLED' as const }, 'ana', PASSWORD],
      ['a pending account', { status: 'PENDING' as const }, 'ana', PASSWORD],
      [
        'an expired generated password (CA-31)',
        { credential: PasswordCredential.reconstitute(`hashed:${PASSWORD}`, true, NOW) },
        'ana',
        PASSWORD,
      ],
    ])('answers the same for %s', async (_label, changes, username, password) => {
      portal.account(changes);

      await expect(portal.start(username, password)).rejects.toMatchObject({
        code: 'INVALID_CREDENTIALS',
      });
      // One verification in every case, so the time does not tell them apart.
      expect(portal.passwordHasher.verify).toHaveBeenCalledOnce();
      expect(portal.limiter.succeeded).toHaveLength(0);
      expect(portal.auditedTypes()).toEqual(['ADMIN_SIGN_IN_FAILED']);
    });

    it('never audits what a stranger typed', async () => {
      await expect(portal.start('my-secret', 'my-secret')).rejects.toThrow();

      expect(JSON.stringify(portal.publisher.published)).not.toContain('my-secret');
    });

    it('makes a blocked attempt wait without checking the password', async () => {
      portal.limiter.waitMs = 29_500;

      await expect(portal.start()).rejects.toMatchObject({
        code: 'SIGN_IN_ATTEMPTS_EXCEEDED',
        retryAfterSeconds: 30,
      });
      expect(portal.passwordHasher.verify).not.toHaveBeenCalled();
    });
  });

  describe('passkey', () => {
    it('opens a session with the right passkey (CA-32)', async () => {
      const session = await portal.authenticate(await portal.signIn());

      expect(session).toMatchObject({
        actor: { userId: 'user-1', role: 'HR_MANAGER' },
        username: 'ana',
      });
      expect(portal.adminUsers.stored[0]?.passkeys[0]?.signatureCounter).toBe(1);
      expect(portal.auditedTypes()).toEqual(['ADMIN_SIGNED_IN']);
    });

    it('stores only digests of the tokens (ADR-015 §1)', async () => {
      const { signInToken } = await portal.start();
      expect([...portal.ceremonies.pending.keys()]).toEqual([`SIGN_IN:digest:${signInToken}`]);

      const sessionToken = await portal.signIn();
      const [session] = portal.sessions.stored.values();
      expect(session?.tokenHash).toBe(`digest:${sessionToken}`);
      expect(JSON.stringify(portal.publisher.published)).not.toContain(sessionToken);
    });

    it("rejects another user's passkey, once and for all (CA-32)", async () => {
      const { signInToken, passkeyOptions } = await portal.start();
      const signed = passkeyOptions.challenge;

      await expect(portal.complete(signInToken, { id: 'key-9', signed })).rejects.toMatchObject({
        code: 'PASSKEY_REJECTED',
      });
      await expect(portal.complete(signInToken, { id: 'key-1', signed })).rejects.toMatchObject({
        code: 'SIGN_IN_EXPIRED',
      });
      expect(portal.sessions.stored.size).toBe(0);
      expect(portal.auditedTypes()).toEqual(['ADMIN_SIGN_IN_FAILED']);
    });

    it('registers the first passkey before opening the session (CA-33)', async () => {
      portal.account({ passkeys: [] });

      const { signInToken, passkeyAction, passkeyOptions } = await portal.start();
      expect(passkeyAction).toBe('REGISTER');
      await portal.complete(signInToken, { id: 'new-key', signed: passkeyOptions.challenge });

      expect(portal.adminUsers.stored[0]?.passkeys).toMatchObject([
        { credentialId: 'new-key', registeredAt: NOW },
      ]);
      expect(portal.sessions.stored.size).toBe(1);
      expect(portal.auditedTypes()).toEqual(['ADMIN_PASSKEY_REGISTERED', 'ADMIN_SIGNED_IN']);
    });

    it('registers a first passkey only once, even with two sign-ins under way', async () => {
      portal.account({ passkeys: [] });
      const [first, second] = [await portal.start(), await portal.start()];
      const signed = first.passkeyOptions.challenge;
      await portal.complete(first.signInToken, { id: 'new-key', signed });

      await expect(
        portal.complete(second.signInToken, { id: 'intruder', signed }),
      ).rejects.toMatchObject({ code: 'SIGN_IN_EXPIRED' });
      expect(portal.adminUsers.stored[0]?.passkeys).toHaveLength(1);
    });

    it.each([
      ['the account was disabled', { status: 'DISABLED' as const }],
      ['its password changed', { credential: PasswordCredential.chosen('hashed:another') }],
      ['its passkeys were reset', { passkeys: [] }],
    ])('rejects the second step when %s meanwhile', async (_label, changes) => {
      const { signInToken, passkeyOptions } = await portal.start();
      portal.account(changes);

      await expect(
        portal.complete(signInToken, { id: 'key-1', signed: passkeyOptions.challenge }),
      ).rejects.toMatchObject({ code: 'SIGN_IN_EXPIRED' });
    });
  });

  describe('generated password (RF-11)', () => {
    const tomorrow = new Date(NOW.getTime() + DAY);

    beforeEach(() => {
      portal.account({
        credential: PasswordCredential.reconstitute(`hashed:${PASSWORD}`, true, tomorrow),
        passkeys: [],
      });
    });

    it('is replaced in the same step that registers the passkey', async () => {
      const { signInToken, mustChangePassword, passkeyOptions } = await portal.start();
      expect(mustChangePassword).toBe(true);
      const response = { id: 'new-key', signed: passkeyOptions.challenge };
      await portal.complete(signInToken, response, 'a brand new password');

      expect(portal.adminUsers.stored[0]?.credential).toMatchObject({
        passwordHash: 'hashed:a brand new password',
        mustChangePassword: false,
        expiresAt: null,
      });
      expect(portal.auditedTypes()).toEqual([
        'ADMIN_PASSKEY_REGISTERED',
        'ADMIN_PASSWORD_CHANGED',
        'ADMIN_SIGNED_IN',
      ]);
    });

    it.each([
      ['is missing', undefined, 'NOT_BLANK'],
      ['is the generated one', PASSWORD, 'PASSWORD_UNCHANGED'],
      ['is a common one', 'password1234', 'COMMON_PASSWORD'],
    ])('is not accepted when the new one %s', async (_label, newPassword, code) => {
      const { signInToken, passkeyOptions } = await portal.start();
      const response = { id: 'new-key', signed: passkeyOptions.challenge };

      await expect(portal.complete(signInToken, response, newPassword)).rejects.toMatchObject({
        issues: [{ field: 'newPassword', code }],
      });
      expect(portal.sessions.stored.size).toBe(0);
    });

    it('can be corrected after the policy rejects the new one', async () => {
      const { signInToken, passkeyOptions } = await portal.start();
      const response = { id: 'new-key', signed: passkeyOptions.challenge };
      await expect(portal.complete(signInToken, response, 'short')).rejects.toThrow();

      await expect(
        portal.complete(signInToken, response, 'a brand new password'),
      ).resolves.toMatchObject({ username: 'ana' });
    });

    it('cannot change a password that needs no change', async () => {
      portal.account();
      const { signInToken, passkeyOptions } = await portal.start();
      const response = { id: 'key-1', signed: passkeyOptions.challenge };

      await expect(
        portal.complete(signInToken, response, 'a brand new password'),
      ).rejects.toMatchObject({ code: 'PASSWORD_CHANGE_NOT_REQUIRED' });
    });
  });

  describe('session (CA-55, CA-56)', () => {
    const rejection = { code: 'SESSION_REQUIRED' };

    it('ends after 30 minutes without use, and use extends it', async () => {
      const token = await portal.signIn();
      portal.clock.advance(29 * MINUTE);
      await portal.authenticate(token);
      portal.clock.advance(29 * MINUTE);
      await portal.authenticate(token);
      portal.clock.advance(30 * MINUTE);

      await expect(portal.authenticate(token)).rejects.toMatchObject(rejection);
    });

    it('lasts up to 30 days when kept', async () => {
      const token = await portal.signIn({ keepSignedIn: true });
      portal.clock.advance(30 * DAY - 1);
      await portal.authenticate(token);
      portal.clock.advance(1);

      await expect(portal.authenticate(token)).rejects.toMatchObject(rejection);
    });

    it('stops at once when the account is disabled, and follows its role', async () => {
      const token = await portal.signIn();
      portal.account({ role: 'HR_VIEWER' });
      expect((await portal.authenticate(token)).actor.role).toBe('HR_VIEWER');

      portal.account({ status: 'DISABLED' });
      await expect(portal.authenticate(token)).rejects.toMatchObject(rejection);
    });

    it('rejects an unknown token', async () => {
      await expect(portal.authenticate('forged')).rejects.toMatchObject(rejection);
    });

    it('signs out of one session or of all', async () => {
      const [first, second, third] = [
        await portal.signIn(),
        await portal.signIn(),
        await portal.signIn(),
      ];

      await portal.signOut(await portal.authenticate(first), 'CURRENT');
      await expect(portal.authenticate(first)).rejects.toMatchObject(rejection);
      await portal.signOut(await portal.authenticate(second), 'ALL');
      await expect(portal.authenticate(third)).rejects.toMatchObject(rejection);
      expect(portal.publisher.published.at(-1)).toMatchObject({
        type: 'ADMIN_SESSIONS_REVOKED',
        details: { adminUserId: 'user-1', revokedSessions: 2 },
      });
    });
  });

  describe('reauthentication and more passkeys (CA-37, CA-56)', () => {
    it('adds a second passkey and signs in with either', async () => {
      const session = await portal.authenticate(await portal.signIn());
      const { ceremonyId, passkeyOptions } = await portal.startAddition(session);
      await portal.completeAddition(session, ceremonyId, {
        id: 'key-2',
        signed: passkeyOptions.challenge,
      });

      for (const credentialId of ['key-1', 'key-2']) {
        await expect(portal.signIn({ credentialId })).resolves.toEqual(expect.any(String));
      }
    });

    it('asks for the passkey again before a sensitive action', async () => {
      const token = await portal.signIn();
      portal.clock.advance(5 * MINUTE);
      const session = await portal.authenticate(token);
      await expect(portal.startAddition(session)).rejects.toMatchObject({
        code: 'REAUTHENTICATION_REQUIRED',
      });

      const { ceremonyId, passkeyOptions } = await portal.startReauthentication(session);
      const response = { id: 'key-1', signed: passkeyOptions.challenge };
      await portal.completeReauthentication(session, ceremonyId, response);

      await expect(portal.startAddition(await portal.authenticate(token))).resolves.toBeDefined();
      expect(portal.auditedTypes()).toEqual(['ADMIN_SIGNED_IN', 'ADMIN_REAUTHENTICATED']);
    });

    it('does not accept a wrong passkey or the prompt of another session', async () => {
      const [mine, other] = [
        await portal.authenticate(await portal.signIn()),
        await portal.authenticate(await portal.signIn()),
      ];
      const prompt = await portal.startReauthentication(mine);
      const signed = prompt.passkeyOptions.challenge;
      await expect(
        portal.completeReauthentication(other, prompt.ceremonyId, { id: 'key-1', signed }),
      ).rejects.toMatchObject({ code: 'PASSKEY_CHALLENGE_EXPIRED' });

      const retry = await portal.startReauthentication(mine);
      await expect(
        portal.completeReauthentication(mine, retry.ceremonyId, { id: 'key-9', signed }),
      ).rejects.toMatchObject({ code: 'PASSKEY_REJECTED' });
    });
  });
});
