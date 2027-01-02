import type { Passkey } from '@core/domain';

/** JSON that travels between the browser's WebAuthn API and the verifier, opaque to the core. */
export type WebAuthnJson = Readonly<Record<string, unknown>>;

export interface PasskeyRegistrationUser {
  readonly userId: string;
  readonly username: string;
}

export interface PasskeyRequest {
  /** Random value the authenticator must sign; stored until the answer arrives. */
  readonly challenge: string;
  /** Options for `navigator.credentials.create()` or `.get()`, as JSON. */
  readonly options: WebAuthnJson;
}

export type RegisteredPasskey = Omit<Passkey, 'registeredAt'>;
export type PasskeyUse = Pick<Passkey, 'credentialId' | 'signatureCounter'>;

/** WebAuthn on the server (ADR-013 §3), always with user verification. */
export interface PasskeyVerifier {
  /** Authenticators that already hold one of `existing` refuse to register again. */
  createRegistration(
    user: PasskeyRegistrationUser,
    existing?: readonly Passkey[],
  ): Promise<PasskeyRequest>;

  /** The registered passkey, or `null` when the response does not prove it. */
  verifyRegistration(challenge: string, response: WebAuthnJson): Promise<RegisteredPasskey | null>;

  createAuthentication(allowed: readonly Passkey[]): Promise<PasskeyRequest>;

  /** Which of the `allowed` passkeys signed the challenge, or `null` when none did. */
  verifyAuthentication(
    challenge: string,
    response: WebAuthnJson,
    allowed: readonly Passkey[],
  ): Promise<PasskeyUse | null>;
}

export const PASSKEY_VERIFIER = Symbol('PasskeyVerifier');
