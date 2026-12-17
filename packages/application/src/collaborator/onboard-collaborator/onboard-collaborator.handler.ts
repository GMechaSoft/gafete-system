import {
  AdministrativePermissions,
  CLOCK,
  COLLABORATOR_REPOSITORY,
  Collaborator,
  PasswordCredential,
  type Clock,
  type CollaboratorRepository,
} from '@core/domain';
import { Inject } from '@nestjs/common';
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs';
import { assertAdministrativePermission } from '../../authorization/administrative-actor.js';
import {
  INITIAL_ACCESS_PROVISIONER,
  type InitialAccessProvisioner,
} from '../../initial-access/initial-access-provisioner.js';
import { AUDIT_PUBLISHER, type AuditPublisher } from '../../sdk/ports/audit-publisher.js';
import { ID_GENERATOR, type IdGenerator } from '../../sdk/ports/id-generator.js';
import { UNIT_OF_WORK, type UnitOfWork } from '../../sdk/ports/unit-of-work.js';
import { CollaboratorAuditEvents } from '../collaborator-audit-events.js';
import { OnboardCollaboratorCommand } from './onboard-collaborator.command.js';
import type { OnboardedCollaboratorDto } from './onboarded-collaborator.dto.js';

/**
 * Onboards a collaborator (RF-11, CA-19, CA-21, CA-28): an Administrator or Human
 * Resources – Manager registers an active collaborator, who gets a random temporary password
 * that must be changed on first sign-in and expires at the end of the day (ADR-012).
 */
@CommandHandler(OnboardCollaboratorCommand)
export class OnboardCollaboratorHandler implements ICommandHandler<OnboardCollaboratorCommand> {
  constructor(
    @Inject(COLLABORATOR_REPOSITORY) private readonly collaborators: CollaboratorRepository,
    @Inject(INITIAL_ACCESS_PROVISIONER) private readonly initialAccess: InitialAccessProvisioner,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(ID_GENERATOR) private readonly ids: IdGenerator,
    @Inject(AUDIT_PUBLISHER) private readonly auditPublisher: AuditPublisher,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(command: OnboardCollaboratorCommand): Promise<OnboardedCollaboratorDto> {
    assertAdministrativePermission(command.actor, AdministrativePermissions.ONBOARD_COLLABORATOR);

    // Hashing takes tens of milliseconds, so it runs before the transaction opens.
    const access = await this.initialAccess.issue();
    const { collaborator: input } = command;
    const collaborator = Collaborator.create(
      this.ids.newId(),
      {
        username: input.username,
        givenNames: input.givenNames,
        familyNames: input.familyNames,
        corporateEmail: input.corporateEmail,
        employeeNumber: input.employeeNumber,
        jobTitle: input.jobTitle,
      },
      PasswordCredential.generated(access.passwordHash, this.clock),
      this.clock,
    );

    await this.unitOfWork.run(() => this.collaborators.add(collaborator));

    // After commit, never blocking; identifiers only, never the password (CA-19).
    this.auditPublisher.publish({
      eventId: this.ids.newId(),
      type: CollaboratorAuditEvents.ONBOARDED,
      occurredAt: collaborator.onboardedAt,
      origin: 'server',
      details: { collaboratorId: collaborator.id, actorUserId: command.actor.userId },
    });

    return {
      collaboratorId: collaborator.id,
      username: collaborator.username,
      initialAccess: access.result,
    };
  }
}
