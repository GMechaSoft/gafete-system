/** A WebAuthn credential of an administrative account (ADR-013 §3). Never private material. */
export interface Passkey {
  /** Credential id given by the authenticator, base64url. */
  readonly credentialId: string;
  /** COSE public key, base64url. */
  readonly publicKey: string;
  /** Signature counter reported by the authenticator; 0 when it keeps none. */
  readonly signatureCounter: number;
  /** How the browser can reach the authenticator, e.g. `internal` or `usb`. */
  readonly transports: readonly string[];
  readonly registeredAt: Date;
}
