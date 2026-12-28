// Fakes of the administrative identity ports. Excluded from the build.
import {
  AdminIdentityErrorCodes,
  ConflictError,
  type AdminUser,
  type AdminUserRepository,
  type InstallationRepository,
} from '@core/domain';
import type {
  PasskeyChallengeStore,
  PendingPasskeyRegistration,
} from '../admin-identity/ports/passkey-challenge-store.js';
import type {
  PasskeyRegistrationRequest,
  PasskeyRegistrationUser,
  PasskeyVerifier,
  RegisteredPasskey,
  WebAuthnJson,
} from '../admin-identity/ports/passkey-verifier.js';
import type { ServerCodeVerifier } from '../admin-identity/ports/server-code-verifier.js';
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

export class InMemoryPasskeyChallengeStore implements PasskeyChallengeStore {
  readonly pending = new Map<string, PendingPasskeyRegistration>();
  lastTtlSeconds: number | null = null;

  save(id: string, registration: PendingPasskeyRegistration, ttlSeconds: number): Promise<void> {
    this.pending.set(id, registration);
    this.lastTtlSeconds = ttlSeconds;
    return Promise.resolve();
  }

  consume(id: string): Promise<PendingPasskeyRegistration | null> {
    const registration = this.pending.get(id) ?? null;
    this.pending.delete(id);
    return Promise.resolve(registration);
  }
}

/** Accepts only `{ signed: <challenge> }`. */
export class FakePasskeyVerifier implements PasskeyVerifier {
  createRegistration(user: PasskeyRegistrationUser): Promise<PasskeyRegistrationRequest> {
    const challenge = `challenge-for-${user.userId}`;
    return Promise.resolve({ challenge, options: { challenge, user: user.username } });
  }

  verifyRegistration(challenge: string, response: WebAuthnJson): Promise<RegisteredPasskey | null> {
    return Promise.resolve(
      response.signed === challenge
        ? {
            credentialId: 'credential-1',
            publicKey: 'public-key',
            signatureCounter: 0,
            transports: ['internal'],
          }
        : null,
    );
  }
}
