import {
  ADMIN_SESSION_POLICY,
  ADMIN_SESSION_REPOSITORY,
  ADMIN_USER_REPOSITORY,
  AdminIdentityErrorCodes,
  AdminSession,
  AdminUser,
  BusinessRuleViolationError,
  CLOCK,
  DomainValidationError,
  PasswordCredential,
  UnauthorizedError,
  type AdminSessionPolicy,
  type AdminSessionRepository,
  type AdminUserRepository,
  type Clock,
} from '@core/domain';
import { Inject } from '@nestjs/common';
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs';
import {
  COMMON_PASSWORD_CHECKER,
  type CommonPasswordChecker,
} from '../../sdk/ports/common-password-checker.js';
import { ID_GENERATOR, type IdGenerator } from '../../sdk/ports/id-generator.js';
import { PASSWORD_HASHER, type PasswordHasher } from '../../sdk/ports/password-hasher.js';
import { SECRET_TOKENS, type SecretTokens } from '../../sdk/ports/secret-tokens.js';
import { UNIT_OF_WORK, type UnitOfWork } from '../../sdk/ports/unit-of-work.js';
import { AdminIdentityAuditEvents } from '../admin-identity-audit-events.js';
import { AdminIdentityAudit } from '../admin-identity-audit.js';
import { AdminSessionErrorCodes } from '../admin-identity-errors.js';
import {
  PASSKEY_CEREMONY_STORE,
  type PasskeyCeremonies,
  type PasskeyCeremonyStore,
} from '../ports/passkey-ceremony-store.js';
import {
  PASSKEY_VERIFIER,
  type PasskeyVerifier,
  type WebAuthnJson,
} from '../ports/passkey-verifier.js';
import {
  CompleteAdminSignInCommand,
  type OpenedAdminSessionDto,
} from './complete-admin-sign-in.command.js';

type PendingSignIn = PasskeyCeremonies['SIGN_IN'];

@CommandHandler(CompleteAdminSignInCommand)
export class CompleteAdminSignInHandler implements ICommandHandler<CompleteAdminSignInCommand> {
  constructor(
    @Inject(PASSKEY_CEREMONY_STORE) private readonly ceremonies: PasskeyCeremonyStore,
    @Inject(PASSKEY_VERIFIER) private readonly passkeys: PasskeyVerifier,
    @Inject(COMMON_PASSWORD_CHECKER) private readonly commonPasswords: CommonPasswordChecker,
    @Inject(PASSWORD_HASHER) private readonly passwordHasher: PasswordHasher,
    @Inject(ADMIN_USER_REPOSITORY) private readonly adminUsers: AdminUserRepository,
    @Inject(ADMIN_SESSION_REPOSITORY) private readonly sessions: AdminSessionRepository,
    @Inject(ADMIN_SESSION_POLICY) private readonly policy: AdminSessionPolicy,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(SECRET_TOKENS) private readonly tokens: SecretTokens,
    @Inject(ID_GENERATOR) private readonly ids: IdGenerator,
    @Inject(AdminIdentityAudit) private readonly audit: AdminIdentityAudit,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute({ input, ipAddress }: CompleteAdminSignInCommand): Promise<OpenedAdminSessionDto> {
    // First, so a rejected password does not spend the single-use sign-in.
    if (input.newPassword !== undefined) this.checkNewPassword(input.newPassword);
    const pending = await this.ceremonies.consume(
      'SIGN_IN',
      this.tokens.fingerprint(input.signInToken),
    );
    if (!pending) throw signInExpired();
    // Hashing takes tens of milliseconds, so it runs before the transaction opens.
    const newCredential = await this.prepareNewCredential(pending, input.newPassword);

    const sessionToken = this.tokens.issue();
    const opened = await this.unitOfWork.run(async () => {
      const lockedAccount = this.assertStillValid(
        await this.adminUsers.findByIdForUpdate(pending.userId),
        pending,
      );
      if (!(await this.provePasskey(lockedAccount, pending, input.passkeyResponse))) return null;
      if (newCredential) {
        lockedAccount.replaceCredential(newCredential);
        await this.sessions.removeAllOf(lockedAccount.id);
      }
      await this.adminUsers.update(lockedAccount);
      return {
        account: lockedAccount,
        session: await this.open(lockedAccount, pending, sessionToken),
      };
    });

    const details = { adminUserId: pending.userId };
    if (!opened) {
      this.audit.record(AdminIdentityAuditEvents.SIGN_IN_FAILED, ipAddress, details);
      throw new UnauthorizedError(
        AdminSessionErrorCodes.PASSKEY_REJECTED,
        'The passkey response could not be verified.',
      );
    }
    const { account, session } = opened;
    if (pending.registersPasskey) {
      this.audit.record(AdminIdentityAuditEvents.PASSKEY_REGISTERED, ipAddress, details);
    }
    if (newCredential) {
      this.audit.record(AdminIdentityAuditEvents.PASSWORD_CHANGED, ipAddress, details);
    }
    this.audit.record(AdminIdentityAuditEvents.SIGNED_IN, ipAddress, {
      ...details,
      sessionId: session.id,
    });
    return {
      sessionToken,
      keepSignedIn: session.keepSignedIn,
      expiresAt: session.expiresAt,
      username: account.username,
      role: account.role,
    };
  }

  private checkNewPassword(password: string): void {
    AdminUser.checkNewPassword(password, (candidate) => this.commonPasswords.isCommon(candidate));
  }

  /** The credential that replaces a generated password, or `null` when none is due (RF-11). */
  private async prepareNewCredential(
    pending: PendingSignIn,
    newPassword: string | undefined,
  ): Promise<PasswordCredential | null> {
    const { credential } = this.assertStillValid(
      await this.adminUsers.findById(pending.userId),
      pending,
    );
    if (!credential.mustChangePassword) {
      if (newPassword === undefined) return null;
      throw new BusinessRuleViolationError(
        AdminSessionErrorCodes.PASSWORD_CHANGE_NOT_REQUIRED,
        'This sign-in does not change the password.',
      );
    }
    if (newPassword === undefined) throw invalidNewPassword('NOT_BLANK');
    if (await this.passwordHasher.verify(newPassword, credential.passwordHash)) {
      throw invalidNewPassword('PASSWORD_UNCHANGED');
    }
    return PasswordCredential.chosen(await this.passwordHasher.hash(newPassword));
  }

  /** The account may have been disabled, or its password or passkeys changed, meanwhile. */
  private assertStillValid(account: AdminUser | null, pending: PendingSignIn): AdminUser {
    const isValid =
      account !== null &&
      account.canSignIn(this.clock) &&
      this.tokens.fingerprint(account.credential.passwordHash) === pending.credentialFingerprint &&
      pending.registersPasskey === (account.passkeys.length === 0);
    if (!isValid) throw signInExpired();
    return account;
  }

  private async provePasskey(
    account: AdminUser,
    { challenge, registersPasskey }: PendingSignIn,
    response: WebAuthnJson,
  ): Promise<boolean> {
    if (registersPasskey) {
      const passkey = await this.passkeys.verifyRegistration(challenge, response);
      if (passkey) account.addPasskey({ ...passkey, registeredAt: this.clock.now() });
      return passkey !== null;
    }
    const use = await this.passkeys.verifyAuthentication(challenge, response, account.passkeys);
    if (use) account.recordPasskeyUse(use.credentialId, use.signatureCounter);
    return use !== null;
  }

  private async open(
    account: AdminUser,
    { keepSignedIn }: PendingSignIn,
    sessionToken: string,
  ): Promise<AdminSession> {
    const session = AdminSession.open(
      {
        id: this.ids.newId(),
        tokenHash: this.tokens.fingerprint(sessionToken),
        adminUserId: account.id,
        keepSignedIn,
      },
      this.policy,
      this.clock,
    );
    const now = this.clock.now();
    await this.sessions.removeInactive({
      expiredBy: now,
      idleSince: new Date(now.getTime() - this.policy.idleTimeoutMs),
    });
    await this.sessions.add(session);
    return session;
  }
}

function signInExpired(): UnauthorizedError {
  return new UnauthorizedError(
    AdminSessionErrorCodes.SIGN_IN_EXPIRED,
    'The sign-in is unknown, expired or used, or its account changed.',
  );
}

function invalidNewPassword(code: string): DomainValidationError {
  return new DomainValidationError(
    [{ field: 'newPassword', code, params: {} }],
    AdminIdentityErrorCodes.INVALID_NEW_PASSWORD,
  );
}
