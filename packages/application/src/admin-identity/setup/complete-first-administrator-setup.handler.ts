import {
  ADMIN_USER_REPOSITORY,
  AdminUser,
  BusinessRuleViolationError,
  CLOCK,
  INSTALLATION_REPOSITORY,
  PasswordCredential,
  type AdminUserRepository,
  type Clock,
  type InstallationRepository,
} from '@core/domain';
import { Inject } from '@nestjs/common';
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs';
import { AUDIT_PUBLISHER, type AuditPublisher } from '../../sdk/ports/audit-publisher.js';
import {
  COMMON_PASSWORD_CHECKER,
  type CommonPasswordChecker,
} from '../../sdk/ports/common-password-checker.js';
import { ID_GENERATOR, type IdGenerator } from '../../sdk/ports/id-generator.js';
import { PASSWORD_HASHER, type PasswordHasher } from '../../sdk/ports/password-hasher.js';
import { UNIT_OF_WORK, type UnitOfWork } from '../../sdk/ports/unit-of-work.js';
import {
  AdminIdentityAuditEvents,
  AdminIdentityAuditSources,
} from '../admin-identity-audit-events.js';
import { SetupErrorCodes } from '../admin-identity-errors.js';
import {
  PASSKEY_CHALLENGE_STORE,
  type PasskeyChallengeStore,
} from '../ports/passkey-challenge-store.js';
import {
  PASSKEY_VERIFIER,
  type PasskeyVerifier,
  type RegisteredPasskey,
} from '../ports/passkey-verifier.js';
import {
  CompleteFirstAdministratorSetupCommand,
  type FirstAdministratorDto,
  type PasskeyAnswer,
} from './complete-first-administrator-setup.command.js';
import { SetupGate } from './setup-gate.js';

@CommandHandler(CompleteFirstAdministratorSetupCommand)
export class CompleteFirstAdministratorSetupHandler implements ICommandHandler<CompleteFirstAdministratorSetupCommand> {
  constructor(
    @Inject(SetupGate) private readonly gate: SetupGate,
    @Inject(COMMON_PASSWORD_CHECKER) private readonly commonPasswords: CommonPasswordChecker,
    @Inject(PASSKEY_VERIFIER) private readonly passkeys: PasskeyVerifier,
    @Inject(PASSKEY_CHALLENGE_STORE) private readonly challenges: PasskeyChallengeStore,
    @Inject(PASSWORD_HASHER) private readonly passwordHasher: PasswordHasher,
    @Inject(ADMIN_USER_REPOSITORY) private readonly adminUsers: AdminUserRepository,
    @Inject(INSTALLATION_REPOSITORY) private readonly installation: InstallationRepository,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(ID_GENERATOR) private readonly ids: IdGenerator,
    @Inject(AUDIT_PUBLISHER) private readonly auditPublisher: AuditPublisher,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(command: CompleteFirstAdministratorSetupCommand): Promise<FirstAdministratorDto> {
    const { input } = command;
    await this.gate.assertMayEnter(input.serverCode);
    // Again: this step does not trust that the first one saw the same data.
    const profile = AdminUser.checkRegistration(input, input.password, (password) =>
      this.commonPasswords.isCommon(password),
    );
    const { userId, passkey } = await this.registerPasskey(profile.username, command.passkey);

    // Hashing takes tens of milliseconds, so it runs before the transaction opens.
    const credential = PasswordCredential.chosen(await this.passwordHasher.hash(input.password));
    const administrator = AdminUser.createFirstAdministrator(
      userId,
      profile,
      credential,
      { ...passkey, registeredAt: this.clock.now() },
      this.clock,
    );

    await this.unitOfWork.run(async () => {
      // First, so a concurrent wizard waits here and fails with 409 (ADR-014 §6).
      await this.installation.completeSetup(administrator.createdAt);
      await this.adminUsers.add(administrator);
    });

    // After commit; never the server code or the password (ADR-014 §4).
    this.auditPublisher.publish({
      eventId: this.ids.newId(),
      type: AdminIdentityAuditEvents.ADMINISTRATOR_CREATED,
      occurredAt: administrator.createdAt,
      origin: 'server',
      details: {
        adminUserId: administrator.id,
        source: AdminIdentityAuditSources.SETUP_WIZARD,
        ...(command.ipAddress === undefined ? {} : { ipAddress: command.ipAddress }),
      },
    });

    return { userId: administrator.id, username: administrator.username };
  }

  private async registerPasskey(
    username: string,
    { registrationId, response }: PasskeyAnswer,
  ): Promise<{ userId: string; passkey: RegisteredPasskey }> {
    const pending = await this.challenges.consume(registrationId);
    if (pending?.username !== username) {
      throw new BusinessRuleViolationError(
        SetupErrorCodes.PASSKEY_REGISTRATION_EXPIRED,
        'The passkey registration is unknown, expired, used or for another username.',
      );
    }
    const passkey = await this.passkeys.verifyRegistration(pending.challenge, response);
    if (!passkey) {
      throw new BusinessRuleViolationError(
        SetupErrorCodes.PASSKEY_REGISTRATION_REJECTED,
        'The passkey response could not be verified.',
      );
    }
    return { userId: pending.userId, passkey };
  }
}
