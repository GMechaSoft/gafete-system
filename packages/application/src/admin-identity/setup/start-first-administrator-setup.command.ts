import { Command } from '@nestjs/cqrs';
import type { WebAuthnJson } from '../ports/passkey-verifier.js';
import type { FirstAdministratorInput } from './first-administrator-input.js';

export interface PasskeyRegistrationDto {
  /** Sent back with the browser's answer; valid once and for a few minutes. */
  readonly registrationId: string;
  readonly passkeyOptions: WebAuthnJson;
}

/** First step of the wizard: checks the data and asks for a passkey. Stores no account. */
export class StartFirstAdministratorSetupCommand extends Command<PasskeyRegistrationDto> {
  constructor(readonly input: FirstAdministratorInput) {
    super();
  }
}
