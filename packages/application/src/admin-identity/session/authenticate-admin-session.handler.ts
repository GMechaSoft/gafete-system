import {
  ADMIN_SESSION_POLICY,
  ADMIN_SESSION_REPOSITORY,
  ADMIN_USER_REPOSITORY,
  CLOCK,
  UnauthorizedError,
  type AdminSessionPolicy,
  type AdminSessionRepository,
  type AdminUserRepository,
  type Clock,
} from '@core/domain';
import { Inject } from '@nestjs/common';
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs';
import { SECRET_TOKENS, type SecretTokens } from '../../sdk/ports/secret-tokens.js';
import { AdminSessionErrorCodes } from '../admin-identity-errors.js';
import { AuthenticateAdminSessionCommand } from './authenticate-admin-session.command.js';
import type { AuthenticatedAdminSession } from './authenticated-admin-session.js';

@CommandHandler(AuthenticateAdminSessionCommand)
export class AuthenticateAdminSessionHandler implements ICommandHandler<AuthenticateAdminSessionCommand> {
  constructor(
    @Inject(ADMIN_SESSION_REPOSITORY) private readonly sessions: AdminSessionRepository,
    @Inject(ADMIN_USER_REPOSITORY) private readonly adminUsers: AdminUserRepository,
    @Inject(ADMIN_SESSION_POLICY) private readonly policy: AdminSessionPolicy,
    @Inject(SECRET_TOKENS) private readonly tokens: SecretTokens,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** @throws {UnauthorizedError} when there is no active session of an enabled account. */
  async execute({
    sessionToken,
  }: AuthenticateAdminSessionCommand): Promise<AuthenticatedAdminSession> {
    const session = await this.sessions.findByTokenHash(this.tokens.fingerprint(sessionToken));
    if (!session?.isActive(this.policy, this.clock)) throw sessionRequired();
    // Read on every request, so disabling an account or changing its role applies at once.
    const account = await this.adminUsers.findById(session.adminUserId);
    if (!account?.isEnabled) throw sessionRequired();

    if (session.recordActivity(this.clock)) {
      await this.sessions.saveActivity(session.id, session.lastActivityAt);
    }
    return {
      sessionId: session.id,
      actor: { userId: account.id, role: account.role },
      username: account.username,
      passkeyVerifiedAt: session.passkeyVerifiedAt,
    };
  }
}

function sessionRequired(): UnauthorizedError {
  return new UnauthorizedError(
    AdminSessionErrorCodes.SESSION_REQUIRED,
    'There is no active session.',
  );
}
