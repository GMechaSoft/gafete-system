import type { AdministrativeRole } from '@core/domain';
import { Command } from '@nestjs/cqrs';
import type { WebAuthnJson } from '../ports/passkey-verifier.js';

export interface PasskeySignInInput {
  readonly signInToken: string;
  /** `AuthenticationResponseJSON`, or `RegistrationResponseJSON` for a first passkey. */
  readonly passkeyResponse: WebAuthnJson;
  /** Only when the first step asked for it. */
  readonly newPassword: string | undefined;
}

export interface OpenedAdminSessionDto {
  /** Goes only into the session cookie (ADR-015 §2). */
  readonly sessionToken: string;
  readonly keepSignedIn: boolean;
  readonly expiresAt: Date;
  readonly username: string;
  readonly role: AdministrativeRole;
}

/** Second factor of the admin web sign-in: opens the session (CA-32, CA-33). */
export class CompleteAdminSignInCommand extends Command<OpenedAdminSessionDto> {
  constructor(
    readonly input: PasskeySignInInput,
    readonly ipAddress: string | undefined,
  ) {
    super();
  }
}
