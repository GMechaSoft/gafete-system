import type {
  PasskeyRegistrationRequest,
  PasskeyRegistrationUser,
  PasskeyVerifier,
  RegisteredPasskey,
  WebAuthnJson,
} from '@core/application';
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';

export interface RelyingParty {
  /** Name the browser shows in the passkey prompt. */
  readonly name: string;
  /** Domain of the admin web app (ADR-013 §5). */
  readonly id: string;
  /** Exact origin of the admin web app, e.g. `https://gafete.example.com`. */
  readonly origin: string;
}

const PROMPT_TIMEOUT_MS = 120_000;

/** WebAuthn with `@simplewebauthn/server` (ADR-013 §3). User verification is mandatory. */
export class SimpleWebAuthnPasskeyVerifier implements PasskeyVerifier {
  constructor(private readonly relyingParty: RelyingParty) {}

  async createRegistration({
    userId,
    username,
  }: PasskeyRegistrationUser): Promise<PasskeyRegistrationRequest> {
    const options = await generateRegistrationOptions({
      rpName: this.relyingParty.name,
      rpID: this.relyingParty.id,
      userID: new TextEncoder().encode(userId),
      userName: username,
      userDisplayName: username,
      timeout: PROMPT_TIMEOUT_MS,
      attestationType: 'none',
      authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
    });
    return { challenge: options.challenge, options: { ...options } };
  }

  async verifyRegistration(
    challenge: string,
    response: WebAuthnJson,
  ): Promise<RegisteredPasskey | null> {
    const verification = await this.verify(challenge, response);
    if (!verification?.verified) return null;

    const { credential } = verification.registrationInfo;
    return {
      credentialId: credential.id,
      publicKey: Buffer.from(credential.publicKey).toString('base64url'),
      signatureCounter: credential.counter,
      transports: credential.transports ?? [],
    };
  }

  /** The library throws on any malformed or mismatched response: for the caller, a rejection. */
  private async verify(
    challenge: string,
    response: WebAuthnJson,
  ): Promise<Awaited<ReturnType<typeof verifyRegistrationResponse>> | null> {
    try {
      return await verifyRegistrationResponse({
        // Untrusted JSON: the library checks its shape.
        response: response as unknown as RegistrationResponseJSON,
        expectedChallenge: challenge,
        expectedOrigin: this.relyingParty.origin,
        expectedRPID: this.relyingParty.id,
        requireUserVerification: true,
      });
    } catch {
      return null;
    }
  }
}
