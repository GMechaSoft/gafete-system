// A software WebAuthn authenticator for tests. Excluded from the build.
import { createHash, generateKeyPairSync, randomBytes, sign, type KeyObject } from 'node:crypto';
import type { WebAuthnJson } from '@core/application';
import { isoCBOR } from '@simplewebauthn/server/helpers';

export interface AuthenticatorAnswerOptions {
  readonly challenge: string;
  readonly origin: string;
  readonly rpId: string;
  readonly userVerified?: boolean;
}

const FLAG_USER_PRESENT = 0x01;
const FLAG_USER_VERIFIED = 0x04;
const FLAG_CREDENTIAL_DATA = 0x40;

/** What a browser answers to `navigator.credentials.create()`: ES256, `none` attestation. */
export function createRegistrationResponse(answer: AuthenticatorAnswerOptions): WebAuthnJson {
  return new SoftwareAuthenticator().register(answer);
}

/** One passkey: registers itself and then signs in with the same key. */
export class SoftwareAuthenticator {
  readonly #keys = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  readonly #credentialId = randomBytes(32);

  register(answer: AuthenticatorAnswerOptions): WebAuthnJson {
    return attest(answer, this.#keys.publicKey, this.#credentialId);
  }

  /** What a browser answers to `navigator.credentials.get()`. */
  authenticate(answer: AuthenticatorAnswerOptions & { counter?: number }): WebAuthnJson {
    const counter = Buffer.alloc(4);
    counter.writeUInt32BE(answer.counter ?? 0);
    const authenticatorData = Buffer.concat([
      createHash('sha256').update(answer.rpId).digest(),
      Buffer.from([FLAG_USER_PRESENT | ((answer.userVerified ?? true) ? FLAG_USER_VERIFIED : 0)]),
      counter,
    ]);
    const clientData = clientDataOf('webauthn.get', answer);
    const signedData = Buffer.concat([
      authenticatorData,
      createHash('sha256').update(clientData).digest(),
    ]);
    const id = this.#credentialId.toString('base64url');
    return {
      id,
      rawId: id,
      type: 'public-key',
      clientExtensionResults: {},
      response: {
        clientDataJSON: clientData.toString('base64url'),
        authenticatorData: authenticatorData.toString('base64url'),
        signature: sign('sha256', signedData, this.#keys.privateKey).toString('base64url'),
      },
    };
  }
}

function clientDataOf(type: string, { challenge, origin }: AuthenticatorAnswerOptions): Buffer {
  return Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false }));
}

function attest(
  answer: AuthenticatorAnswerOptions,
  publicKey: KeyObject,
  credentialId: Buffer,
): WebAuthnJson {
  const { x: xCoordinate = '', y: yCoordinate = '' } = publicKey.export({ format: 'jwk' });
  const coseKey = new Map<number, number | Uint8Array>([
    [1, 2], // Key type: EC2.
    [3, -7], // Algorithm: ES256.
    [-1, 1], // Curve: P-256.
    [-2, new Uint8Array(Buffer.from(xCoordinate, 'base64url'))],
    [-3, new Uint8Array(Buffer.from(yCoordinate, 'base64url'))],
  ]);
  const flags =
    FLAG_USER_PRESENT |
    FLAG_CREDENTIAL_DATA |
    ((answer.userVerified ?? true) ? FLAG_USER_VERIFIED : 0);
  const authenticatorData = Buffer.concat([
    createHash('sha256').update(answer.rpId).digest(),
    Buffer.from([flags]),
    Buffer.alloc(4), // Signature counter.
    Buffer.alloc(16), // AAGUID.
    Buffer.from([0, credentialId.length]),
    credentialId,
    isoCBOR.encode(coseKey),
  ]);
  const attestationObject = isoCBOR.encode(
    new Map<string, unknown>([
      ['fmt', 'none'],
      ['attStmt', new Map()],
      ['authData', new Uint8Array(authenticatorData)],
    ]) as Parameters<typeof isoCBOR.encode>[0],
  );
  const id = credentialId.toString('base64url');
  return {
    id,
    rawId: id,
    type: 'public-key',
    clientExtensionResults: {},
    response: {
      clientDataJSON: clientDataOf('webauthn.create', answer).toString('base64url'),
      attestationObject: Buffer.from(attestationObject).toString('base64url'),
      transports: ['internal'],
    },
  };
}
