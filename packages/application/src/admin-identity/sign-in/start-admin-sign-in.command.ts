import { Command } from '@nestjs/cqrs';
import type { WebAuthnJson } from '../ports/passkey-verifier.js';

export interface AdminCredentialsInput {
  readonly username: string;
  readonly password: string;
  /** "Keep me signed in" (ADR-015 §3). */
  readonly keepSignedIn: boolean;
}

export interface PendingSignInDto {
  /** Proof that the password was right; secret, valid once and for a few minutes. */
  readonly signInToken: string;
  /** `REGISTER` when the user has no passkey yet (CA-33). */
  readonly passkeyAction: 'VERIFY' | 'REGISTER';
  readonly passkeyOptions: WebAuthnJson;
  /** Whether the last step must also bring a new password (RF-11). */
  readonly mustChangePassword: boolean;
}

/** First factor of the admin web sign-in: username and password (CA-32). Opens no session. */
export class StartAdminSignInCommand extends Command<PendingSignInDto> {
  constructor(
    readonly credentials: AdminCredentialsInput,
    readonly ipAddress: string | undefined,
  ) {
    super();
  }
}
