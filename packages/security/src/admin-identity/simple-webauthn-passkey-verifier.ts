import type {
  PasskeyRegistrationUser,
  PasskeyRequest,
  PasskeyUse,
  PasskeyVerifier,
  RegisteredPasskey,
  WebAuthnJson,
} from '@core/application';
import type { Passkey } from '@core/domain';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type AuthenticatorTransport,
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

  async createRegistration(
    { userId, username }: PasskeyRegistrationUser,
    existing: readonly Passkey[] = [],
  ): Promise<PasskeyRequest> {
    const options = await generateRegistrationOptions({
      rpName: this.relyingParty.name,
      rpID: this.relyingParty.id,
      userID: new TextEncoder().encode(userId),
      userName: username,
      userDisplayName: username,
      timeout: PROMPT_TIMEOUT_MS,
      attestationType: 'none',
      excludeCredentials: existing.map(toDescriptor),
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

  async createAuthentication(allowed: readonly Passkey[]): Promise<PasskeyRequest> {
    const options = await generateAuthenticationOptions({
      rpID: this.relyingParty.id,
      timeout: PROMPT_TIMEOUT_MS,
      userVerification: 'required',
      allowCredentials: allowed.map(toDescriptor),
    });
    return { challenge: options.challenge, options: { ...options } };
  }

  async verifyAuthentication(
    challenge: string,
    response: WebAuthnJson,
    allowed: readonly Passkey[],
  ): Promise<PasskeyUse | null> {
    // Another user's passkey is not in the list, so it never gets to the signature (CA-32).
    const passkey = allowed.find(({ credentialId }) => credentialId === response.id);
    if (!passkey) return null;
    try {
      const { verified, authenticationInfo } = await verifyAuthenticationResponse({
        // Untrusted JSON: the library checks its shape.
        response: response as unknown as AuthenticationResponseJSON,
        expectedChallenge: challenge,
        expectedOrigin: this.relyingParty.origin,
        expectedRPID: this.relyingParty.id,
        requireUserVerification: true,
        credential: {
          id: passkey.credentialId,
          publicKey: new Uint8Array(Buffer.from(passkey.publicKey, 'base64url')),
          // A counter that goes back means a cloned authenticator: the library rejects it.
          counter: passkey.signatureCounter,
        },
      });
      return verified
        ? { credentialId: passkey.credentialId, signatureCounter: authenticationInfo.newCounter }
        : null;
    } catch {
      return null;
    }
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

function toDescriptor({ credentialId, transports }: Passkey): {
  id: string;
  transports: AuthenticatorTransport[];
} {
  return { id: credentialId, transports: transports as AuthenticatorTransport[] };
}
