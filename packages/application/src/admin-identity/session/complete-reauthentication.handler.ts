import {
  ADMIN_SESSION_REPOSITORY,
  ADMIN_USER_REPOSITORY,
  CLOCK,
  type AdminSessionRepository,
  type AdminUserRepository,
  type Clock,
} from '@core/domain';
import { Inject } from '@nestjs/common';
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs';
import { UNIT_OF_WORK, type UnitOfWork } from '../../sdk/ports/unit-of-work.js';
import { AdminIdentityAuditEvents } from '../admin-identity-audit-events.js';
import { AdminIdentityAudit } from '../admin-identity-audit.js';
import {
  PASSKEY_CEREMONY_STORE,
  type PasskeyCeremonyStore,
} from '../ports/passkey-ceremony-store.js';
import { PASSKEY_VERIFIER, type PasskeyVerifier } from '../ports/passkey-verifier.js';
import { passkeyChallengeExpired, passkeyRejected } from './passkey-prompt.js';
import { CompleteReauthenticationCommand } from './reauthentication.commands.js';

@CommandHandler(CompleteReauthenticationCommand)
export class CompleteReauthenticationHandler implements ICommandHandler<CompleteReauthenticationCommand> {
  constructor(
    @Inject(PASSKEY_CEREMONY_STORE) private readonly ceremonies: PasskeyCeremonyStore,
    @Inject(PASSKEY_VERIFIER) private readonly passkeys: PasskeyVerifier,
    @Inject(ADMIN_USER_REPOSITORY) private readonly adminUsers: AdminUserRepository,
    @Inject(ADMIN_SESSION_REPOSITORY) private readonly sessions: AdminSessionRepository,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(AdminIdentityAudit) private readonly audit: AdminIdentityAudit,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute({ session, answer, ipAddress }: CompleteReauthenticationCommand): Promise<void> {
    const pending = await this.ceremonies.consume('REAUTHENTICATION', answer.ceremonyId);
    if (pending?.sessionId !== session.sessionId) throw passkeyChallengeExpired();

    await this.unitOfWork.run(async () => {
      const account = await this.adminUsers.findByIdForUpdate(session.actor.userId);
      const use =
        account &&
        (await this.passkeys.verifyAuthentication(
          pending.challenge,
          answer.passkeyResponse,
          account.passkeys,
        ));
      if (!use) throw passkeyRejected();
      account.recordPasskeyUse(use.credentialId, use.signatureCounter);
      await this.adminUsers.update(account);
      await this.sessions.savePasskeyVerification(session.sessionId, this.clock.now());
    });

    this.audit.record(AdminIdentityAuditEvents.REAUTHENTICATED, ipAddress, {
      adminUserId: session.actor.userId,
      sessionId: session.sessionId,
    });
  }
}
