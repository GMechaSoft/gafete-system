// Fakes of the administrative identity ports. Excluded from the build.
import {
  AdminIdentityErrorCodes,
  AdminSession,
  AdminUser,
  ConflictError,
  type AdminSessionRepository,
  type AdminUserRepository,
  type InstallationRepository,
  type Passkey,
} from '@core/domain';
import type {
  PasskeyCeremonies,
  PasskeyCeremonyPurpose,
  PasskeyCeremonyStore,
} from '../admin-identity/ports/passkey-ceremony-store.js';
import type {
  PasskeyRegistrationUser,
  PasskeyRequest,
  PasskeyUse,
  PasskeyVerifier,
  RegisteredPasskey,
  WebAuthnJson,
} from '../admin-identity/ports/passkey-verifier.js';
import type { ServerCodeVerifier } from '../admin-identity/ports/server-code-verifier.js';
import type { SecretTokens } from '../sdk/ports/secret-tokens.js';
import type {
  SignInAttempt,
  SignInAttemptLimiter,
  SignInSubject,
} from '../sdk/ports/sign-in-attempt-limiter.js';
import type { RecordingUnitOfWork } from './fakes.js';

export class InMemoryAdminUserRepository implements AdminUserRepository {
  readonly stored: AdminUser[] = [];

  constructor(private readonly unitOfWork: RecordingUnitOfWork) {}

  add(adminUser: AdminUser): Promise<void> {
    if (!this.unitOfWork.isOpen) {
      return Promise.reject(new Error('Writes must run inside a unit of work.'));
    }
    this.stored.push(adminUser);
    return Promise.resolve();
  }

  findByUsername(username: string): Promise<AdminUser | null> {
    return Promise.resolve(copyOf(this.stored.find((user) => user.username === username)));
  }

  findById(id: string): Promise<AdminUser | null> {
    return Promise.resolve(copyOf(this.stored.find((user) => user.id === id)));
  }

  findByIdForUpdate(id: string): Promise<AdminUser | null> {
    if (!this.unitOfWork.isOpen) {
      return Promise.reject(new Error('Locks are held inside a unit of work.'));
    }
    return this.findById(id);
  }

  update(adminUser: AdminUser): Promise<void> {
    if (!this.unitOfWork.isOpen) {
      return Promise.reject(new Error('Writes must run inside a unit of work.'));
    }
    this.replace(adminUser);
    return Promise.resolve();
  }

  /** Changes an account from the test, as another use case would. */
  replace(adminUser: AdminUser): void {
    const index = this.stored.findIndex((user) => user.id === adminUser.id);
    this.stored[index] = adminUser;
  }

  existsAdministrator(): Promise<boolean> {
    return Promise.resolve(this.stored.some((user) => user.role === 'ADMINISTRATOR'));
  }
}

export class InMemoryInstallationRepository implements InstallationRepository {
  completedAt: Date | null = null;

  constructor(private readonly unitOfWork: RecordingUnitOfWork) {}

  completeSetup(completedAt: Date): Promise<void> {
    if (!this.unitOfWork.isOpen) {
      return Promise.reject(new Error('Writes must run inside a unit of work.'));
    }
    if (this.completedAt) {
      return Promise.reject(new ConflictError(AdminIdentityErrorCodes.SETUP_ALREADY_COMPLETED));
    }
    this.completedAt = completedAt;
    return Promise.resolve();
  }
}

export class FakeServerCodeVerifier implements ServerCodeVerifier {
  constructor(private readonly serverCode: string | null) {}

  get isConfigured(): boolean {
    return this.serverCode !== null;
  }

  matches(serverCode: string): boolean {
    return this.serverCode !== null && this.serverCode === serverCode;
  }
}

/** A copy, like a database read: changes count only once they are stored. */
function copyOf(user: AdminUser | undefined): AdminUser | null {
  if (!user) return null;
  const { id, username, email, role, status, credential, passkeys, createdAt } = user;
  return AdminUser.reconstitute({
    id,
    username,
    email,
    role,
    status,
    credential,
    passkeys,
    createdAt,
  });
}

export class InMemoryAdminSessionRepository implements AdminSessionRepository {
  readonly stored = new Map<string, AdminSession>();

  add(session: AdminSession): Promise<void> {
    this.stored.set(session.id, session);
    return Promise.resolve();
  }

  findByTokenHash(tokenHash: string): Promise<AdminSession | null> {
    const session = [...this.stored.values()].find((stored) => stored.tokenHash === tokenHash);
    return Promise.resolve(session ? withChanges(session, {}) : null);
  }

  saveActivity(sessionId: string, lastActivityAt: Date): Promise<void> {
    return this.change(sessionId, { lastActivityAt });
  }

  savePasskeyVerification(sessionId: string, passkeyVerifiedAt: Date): Promise<void> {
    return this.change(sessionId, { passkeyVerifiedAt });
  }

  remove(sessionId: string): Promise<void> {
    this.stored.delete(sessionId);
    return Promise.resolve();
  }

  removeAllOf(adminUserId: string): Promise<number> {
    const own = [...this.stored.values()].filter((session) => session.adminUserId === adminUserId);
    for (const session of own) this.stored.delete(session.id);
    return Promise.resolve(own.length);
  }

  removeInactive(): Promise<void> {
    return Promise.resolve();
  }

  private change(
    sessionId: string,
    changes: { lastActivityAt?: Date; passkeyVerifiedAt?: Date },
  ): Promise<void> {
    const session = this.stored.get(sessionId);
    if (session) this.stored.set(sessionId, withChanges(session, changes));
    return Promise.resolve();
  }
}

function withChanges(
  session: AdminSession,
  changes: { lastActivityAt?: Date; passkeyVerifiedAt?: Date },
): AdminSession {
  return AdminSession.reconstitute({
    id: session.id,
    tokenHash: session.tokenHash,
    adminUserId: session.adminUserId,
    keepSignedIn: session.keepSignedIn,
    createdAt: session.createdAt,
    lastActivityAt: session.lastActivityAt,
    expiresAt: session.expiresAt,
    passkeyVerifiedAt: session.passkeyVerifiedAt,
    ...changes,
  });
}

export class InMemoryPasskeyCeremonyStore implements PasskeyCeremonyStore {
  readonly pending = new Map<string, PasskeyCeremonies[PasskeyCeremonyPurpose]>();
  lastTtlSeconds: number | null = null;

  save<TPurpose extends PasskeyCeremonyPurpose>(
    purpose: TPurpose,
    ceremonyId: string,
    ceremony: PasskeyCeremonies[TPurpose],
    ttlSeconds: number,
  ): Promise<void> {
    this.pending.set(`${purpose}:${ceremonyId}`, ceremony);
    this.lastTtlSeconds = ttlSeconds;
    return Promise.resolve();
  }

  consume<TPurpose extends PasskeyCeremonyPurpose>(
    purpose: TPurpose,
    ceremonyId: string,
  ): Promise<PasskeyCeremonies[TPurpose] | null> {
    const key = `${purpose}:${ceremonyId}`;
    const ceremony = this.pending.get(key) ?? null;
    this.pending.delete(key);
    return Promise.resolve(ceremony as PasskeyCeremonies[TPurpose] | null);
  }
}

/** Accepts only `{ signed: <challenge> }`, plus the `id` of a known passkey to authenticate. */
export class FakePasskeyVerifier implements PasskeyVerifier {
  createRegistration(user: PasskeyRegistrationUser): Promise<PasskeyRequest> {
    const challenge = `challenge-for-${user.userId}`;
    return Promise.resolve({ challenge, options: { challenge, user: user.username } });
  }

  verifyRegistration(challenge: string, response: WebAuthnJson): Promise<RegisteredPasskey | null> {
    return Promise.resolve(
      response.signed === challenge
        ? {
            credentialId: typeof response.id === 'string' ? response.id : 'credential-1',
            publicKey: 'public-key',
            signatureCounter: 0,
            transports: ['internal'],
          }
        : null,
    );
  }

  createAuthentication(allowed: readonly Passkey[]): Promise<PasskeyRequest> {
    const allowedIds = allowed.map(({ credentialId }) => credentialId);
    const challenge = `prove-${allowedIds.join('+')}`;
    return Promise.resolve({ challenge, options: { challenge, allowedIds } });
  }

  verifyAuthentication(
    challenge: string,
    response: WebAuthnJson,
    allowed: readonly Passkey[],
  ): Promise<PasskeyUse | null> {
    const passkey = allowed.find(({ credentialId }) => credentialId === response.id);
    if (!passkey || response.signed !== challenge) return Promise.resolve(null);
    const { credentialId, signatureCounter } = passkey;
    return Promise.resolve({ credentialId, signatureCounter: signatureCounter + 1 });
  }
}

export class SequentialSecretTokens implements SecretTokens {
  #issued = 0;

  issue(): string {
    this.#issued += 1;
    return `token-${String(this.#issued)}`;
  }

  fingerprint(secret: string): string {
    return `digest:${secret}`;
  }
}

/** Blocks when told to and records what the use case reported. */
export class RecordingSignInAttemptLimiter implements SignInAttemptLimiter {
  waitMs = 0;
  readonly begun: SignInSubject[] = [];
  readonly succeeded: SignInSubject[] = [];

  begin(subject: SignInSubject): Promise<SignInAttempt> {
    this.begun.push(subject);
    return Promise.resolve({ attemptId: 'attempt', waitMs: this.waitMs });
  }

  succeed(subject: SignInSubject): Promise<void> {
    this.succeeded.push(subject);
    return Promise.resolve();
  }
}
