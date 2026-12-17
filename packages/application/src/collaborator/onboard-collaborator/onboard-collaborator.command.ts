import { Command } from '@nestjs/cqrs';
import type { AdministrativeActor } from '../../authorization/administrative-actor.js';
import type { OnboardedCollaboratorDto } from './onboarded-collaborator.dto.js';

/** Data of the collaborator to onboard, as Human Resources entered it (RF-11). */
export interface OnboardCollaboratorInput {
  readonly username: string;
  readonly givenNames: string;
  readonly familyNames: string;
  readonly corporateEmail: string;
  readonly employeeNumber: string;
  readonly jobTitle: string;
}

/** Onboards a collaborator and gives them a temporary password (RF-11, CA-19). */
export class OnboardCollaboratorCommand extends Command<OnboardedCollaboratorDto> {
  constructor(
    readonly actor: AdministrativeActor,
    readonly collaborator: OnboardCollaboratorInput,
  ) {
    super();
  }
}
