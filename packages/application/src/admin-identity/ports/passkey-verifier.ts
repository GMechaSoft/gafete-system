import type { Passkey } from '@core/domain';

/** JSON that travels between the browser's WebAuthn API and the verifier, opaque to the core. */
export type WebAuthnJson = Readonly<Record<string, unknown>>;

export interface PasskeyRegistrationUser {
  readonly userId: string;
  readonly username: string;
}

export interface PasskeyRegistrationRequest {
  /** Random value the authenticator must sign; stored until the answer arrives. */
  readonly challenge: string;
  /** `PublicKeyCredentialCreationOptionsJSON` for `navigator.credentials.create()`. */
  readonly options: WebAuthnJson;
}

export type RegisteredPasskey = Omit<Passkey, 'registeredAt'>;

/** WebAuthn on the server (ADR-013 §3), always with user verification. */
export interface PasskeyVerifier {
  createRegistration(user: PasskeyRegistrationUser): Promise<PasskeyRegistrationRequest>;

  /** The registered passkey, or `null` when the response does not prove it. */
  verifyRegistration(challenge: string, response: WebAuthnJson): Promise<RegisteredPasskey | null>;
}

export const PASSKEY_VERIFIER = Symbol('PasskeyVerifier');
