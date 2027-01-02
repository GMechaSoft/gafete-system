import { ADMIN_SESSION_REPOSITORY, type AdminSessionRepository } from '@core/domain';
import { Inject } from '@nestjs/common';
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs';
import { AdminIdentityAuditEvents } from '../admin-identity-audit-events.js';
import { AdminIdentityAudit } from '../admin-identity-audit.js';
import { SignOutAdminCommand } from './sign-out-admin.command.js';

@CommandHandler(SignOutAdminCommand)
export class SignOutAdminHandler implements ICommandHandler<SignOutAdminCommand> {
  constructor(
    @Inject(ADMIN_SESSION_REPOSITORY) private readonly sessions: AdminSessionRepository,
    @Inject(AdminIdentityAudit) private readonly audit: AdminIdentityAudit,
  ) {}

  async execute({ session, scope, ipAddress }: SignOutAdminCommand): Promise<void> {
    const adminUserId = session.actor.userId;
    if (scope === 'ALL') {
      const revokedSessions = await this.sessions.removeAllOf(adminUserId);
      this.audit.record(AdminIdentityAuditEvents.SESSIONS_REVOKED, ipAddress, {
        adminUserId,
        revokedSessions,
      });
      return;
    }
    await this.sessions.remove(session.sessionId);
    this.audit.record(AdminIdentityAuditEvents.SIGNED_OUT, ipAddress, {
      adminUserId,
      sessionId: session.sessionId,
    });
  }
}
