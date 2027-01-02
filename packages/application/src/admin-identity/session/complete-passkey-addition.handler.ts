import { ADMIN_USER_REPOSITORY, CLOCK, type AdminUserRepository, type Clock } from '@core/domain';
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
import { CompletePasskeyAdditionCommand } from './passkey-addition.commands.js';
import { passkeyChallengeExpired, passkeyRejected } from './passkey-prompt.js';

@CommandHandler(CompletePasskeyAdditionCommand)
export class CompletePasskeyAdditionHandler implements ICommandHandler<CompletePasskeyAdditionCommand> {
  constructor(
    @Inject(PASSKEY_CEREMONY_STORE) private readonly ceremonies: PasskeyCeremonyStore,
    @Inject(PASSKEY_VERIFIER) private readonly passkeys: PasskeyVerifier,
    @Inject(ADMIN_USER_REPOSITORY) private readonly adminUsers: AdminUserRepository,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(AdminIdentityAudit) private readonly audit: AdminIdentityAudit,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** The prompt was only given to a recently verified session and lives a few minutes. */
  async execute({ session, answer, ipAddress }: CompletePasskeyAdditionCommand): Promise<void> {
    const pending = await this.ceremonies.consume('PASSKEY_ADDITION', answer.ceremonyId);
    if (pending?.sessionId !== session.sessionId) throw passkeyChallengeExpired();
    const passkey = await this.passkeys.verifyRegistration(
      pending.challenge,
      answer.passkeyResponse,
    );
    if (!passkey) throw passkeyRejected();

    await this.unitOfWork.run(async () => {
      const account = await this.adminUsers.findByIdForUpdate(session.actor.userId);
      if (!account?.isEnabled) throw passkeyRejected();
      account.addPasskey({ ...passkey, registeredAt: this.clock.now() });
      await this.adminUsers.update(account);
    });

    this.audit.record(AdminIdentityAuditEvents.PASSKEY_REGISTERED, ipAddress, {
      adminUserId: session.actor.userId,
      sessionId: session.sessionId,
    });
  }
}
