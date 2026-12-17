import type { InitialAccessResult } from '../../initial-access/initial-access-provisioner.js';

/**
 * Result of onboarding (ADR-007 §4): the new collaborator's identifiers and their initial
 * access, shown once to Human Resources. Never the password hash.
 */
export interface OnboardedCollaboratorDto {
  readonly collaboratorId: string;
  readonly username: string;
  readonly initialAccess: InitialAccessResult;
}
