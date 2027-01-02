import {
  ADMIN_USER_REPOSITORY,
  AdminUser,
  CLOCK,
  UnauthorizedError,
  type AdminUserRepository,
  type Clock,
} from '@core/domain';
import { Inject } from '@nestjs/common';
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs';
import { RateLimitExceededError } from '../../sdk/errors/application-errors.js';
import { PASSWORD_HASHER, type PasswordHasher } from '../../sdk/ports/password-hasher.js';
import { SECRET_TOKENS, type SecretTokens } from '../../sdk/ports/secret-tokens.js';
import {
  SIGN_IN_ATTEMPT_LIMITER,
  type SignInAttemptLimiter,
  type SignInSubject,
} from '../../sdk/ports/sign-in-attempt-limiter.js';
import { AdminIdentityAuditEvents } from '../admin-identity-audit-events.js';
import { AdminIdentityAudit } from '../admin-identity-audit.js';
import { AdminSessionErrorCodes } from '../admin-identity-errors.js';
import {
  PASSKEY_CEREMONY_STORE,
  PASSKEY_CEREMONY_TTL_SECONDS,
  type PasskeyCeremonyStore,
} from '../ports/passkey-ceremony-store.js';
import { PASSKEY_VERIFIER, type PasskeyVerifier } from '../ports/passkey-verifier.js';
import { StartAdminSignInCommand, type PendingSignInDto } from './start-admin-sign-in.command.js';

@CommandHandler(StartAdminSignInCommand)
export class StartAdminSignInHandler implements ICommandHandler<StartAdminSignInCommand> {
  #decoyHash: Promise<string> | undefined;

  constructor(
    @Inject(SIGN_IN_ATTEMPT_LIMITER) private readonly limiter: SignInAttemptLimiter,
    @Inject(ADMIN_USER_REPOSITORY) private readonly adminUsers: AdminUserRepository,
    @Inject(PASSWORD_HASHER) private readonly passwordHasher: PasswordHasher,
    @Inject(PASSKEY_VERIFIER) private readonly passkeys: PasskeyVerifier,
    @Inject(PASSKEY_CEREMONY_STORE) private readonly ceremonies: PasskeyCeremonyStore,
    @Inject(SECRET_TOKENS) private readonly tokens: SecretTokens,
    @Inject(AdminIdentityAudit) private readonly audit: AdminIdentityAudit,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute({ credentials, ipAddress }: StartAdminSignInCommand): Promise<PendingSignInDto> {
    const username = AdminUser.normalizeUsername(credentials.username);
    const subject: SignInSubject = { realm: 'ADMIN_WEB', username, ipAddress };
    // Before hashing, so blocked attempts cost next to nothing.
    const { attemptId, waitMs } = await this.limiter.begin(subject);
    if (waitMs > 0) {
      throw new RateLimitExceededError(waitMs, AdminSessionErrorCodes.SIGN_IN_ATTEMPTS_EXCEEDED);
    }

    // Text that cannot be a username may not even be storable, such as a NUL character.
    const account = AdminUser.isPossibleUsername(username)
      ? await this.adminUsers.findByUsername(username)
      : null;
    // Unknown accounts verify against a decoy, so the answer takes as long (CA-04).
    const decoyHash = await this.decoyHash();
    const passwordHash = account?.credential.passwordHash ?? decoyHash;
    const isPasswordRight = await this.passwordHasher.verify(credentials.password, passwordHash);
    if (!account || !isPasswordRight || !account.canSignIn(this.clock)) {
      this.audit.record(
        AdminIdentityAuditEvents.SIGN_IN_FAILED,
        ipAddress,
        account ? { adminUserId: account.id } : {},
      );
      throw new UnauthorizedError(
        AdminSessionErrorCodes.INVALID_CREDENTIALS,
        'Unknown account, wrong or expired password, or account not enabled.',
      );
    }
    await this.limiter.succeed(subject, attemptId);
    return this.askForPasskey(account, credentials.keepSignedIn);
  }

  private async askForPasskey(
    account: AdminUser,
    keepSignedIn: boolean,
  ): Promise<PendingSignInDto> {
    const registersPasskey = account.passkeys.length === 0;
    const { challenge, options } = registersPasskey
      ? await this.passkeys.createRegistration({ userId: account.id, username: account.username })
      : await this.passkeys.createAuthentication(account.passkeys);

    const signInToken = this.tokens.issue();
    await this.ceremonies.save(
      'SIGN_IN',
      this.tokens.fingerprint(signInToken),
      {
        challenge,
        userId: account.id,
        registersPasskey,
        credentialFingerprint: this.tokens.fingerprint(account.credential.passwordHash),
        keepSignedIn,
      },
      PASSKEY_CEREMONY_TTL_SECONDS,
    );
    return {
      signInToken,
      passkeyAction: registersPasskey ? 'REGISTER' : 'VERIFY',
      passkeyOptions: options,
      mustChangePassword: account.credential.mustChangePassword,
    };
  }

  /** The hash of a random password nobody knows, computed once with the current cost. */
  private decoyHash(): Promise<string> {
    this.#decoyHash ??= this.passwordHasher.hash(this.tokens.issue());
    return this.#decoyHash;
  }
}
