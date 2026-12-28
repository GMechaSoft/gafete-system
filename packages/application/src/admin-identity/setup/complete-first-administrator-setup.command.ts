import { Command } from '@nestjs/cqrs';
import type { WebAuthnJson } from '../ports/passkey-verifier.js';
import type { FirstAdministratorInput } from './first-administrator-input.js';

export interface FirstAdministratorDto {
  readonly userId: string;
  readonly username: string;
}

export interface PasskeyAnswer {
  readonly registrationId: string;
  /** `RegistrationResponseJSON` of the browser. */
  readonly response: WebAuthnJson;
}

/** Last step of the wizard: creates the first Administrator with its passkey (CA-34). */
export class CompleteFirstAdministratorSetupCommand extends Command<FirstAdministratorDto> {
  constructor(
    readonly input: FirstAdministratorInput,
    readonly passkey: PasskeyAnswer,
    /** For the audit event only (ADR-014 §5). */
    readonly ipAddress: string | undefined,
  ) {
    super();
  }
}
